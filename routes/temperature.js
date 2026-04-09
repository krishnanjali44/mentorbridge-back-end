const express     = require('express');
const router      = express.Router();
const Temperature = require('../models/Temperature');
const Device      = require('../models/Device');
const Alert       = require('../models/Alert');
const User        = require('../models/User');
const auth        = require('../middleware/auth');
const { analyzeTemperature }         = require('../utils/mlEngine');
const { sendEmergencyNotifications } = require('../utils/notifier');

// POST /api/temperature/reading
router.post('/reading', auth, async (req, res) => {
  try {
    const { deviceId, temperature } = req.body;
    if (!deviceId || temperature === undefined)
      return res.status(400).json({ message: 'deviceId and temperature are required' });

    const device = await Device.findOne({ deviceId }).populate('owner');
    if (!device) return res.status(404).json({ message: 'Device not found' });

    const recentReadings = await Temperature.find({ deviceId })
      .sort({ timestamp: -1 }).limit(30).lean();

    const analysis = analyzeTemperature(temperature, recentReadings.reverse(), device.userType);

    const reading = new Temperature({
      device: device._id, deviceId, temperature,
      status: analysis.status, rateOfChange: analysis.rateOfChange,
    });
    await reading.save();

    device.lastTemperature = temperature;
    device.lastReading = new Date();
    await device.save();

    let alert = null;
    if (analysis.alertNeeded) {
      alert = new Alert({
        device: device._id, deviceId, owner: device.owner._id,
        type: analysis.alertType, temperature, message: analysis.alertMessage,
        suggestion: analysis.suggestion, userType: device.userType, severity: analysis.severity,
      });
      await alert.save();

      // Send emergency notifications (SMS / call / email)
      if (analysis.severity === 'critical') {
        const owner = await User.findById(device.owner._id);
        await sendEmergencyNotifications({
          user: owner, device, temperature,
          alertType: analysis.alertType, suggestion: analysis.suggestion,
        });
      }
    }

    let mlAlert = null;
    if (analysis.mlRisk) {
      mlAlert = new Alert({
        device: device._id, deviceId, owner: device.owner._id,
        type: analysis.mlRisk.type, temperature, message: analysis.mlRisk.message,
        suggestion: analysis.mlRisk.suggestion, userType: device.userType, severity: analysis.mlRisk.severity,
      });
      await mlAlert.save();
    }

    const io = req.app.get('io');
    if (io) {
      const payload = {
        deviceId, deviceName: device.name, userType: device.userType,
        temperature, status: analysis.status, trendDescription: analysis.trendDescription,
        rateOfChange: analysis.rateOfChange, escalationLevel: analysis.escalationLevel,
        suggestion: analysis.suggestion, alert, mlAlert, timestamp: new Date(),
      };
      io.to(`user_${device.owner._id}`).emit('temperature_update', payload);
      if (alert || mlAlert)
        io.to(`user_${device.owner._id}`).emit('new_alert', { alert: alert || mlAlert, payload });
    }

    res.json({ reading, analysis, alert, mlAlert });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

// GET /api/temperature/:deviceId
router.get('/:deviceId', auth, async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { limit = 100, from, to } = req.query;
    const query = { deviceId };
    if (from || to) {
      query.timestamp = {};
      if (from) query.timestamp.$gte = new Date(from);
      if (to)   query.timestamp.$lte = new Date(to);
    }
    const readings = await Temperature.find(query).sort({ timestamp: -1 }).limit(parseInt(limit)).lean();
    res.json(readings.reverse());
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/temperature/stats/:deviceId
router.get('/stats/:deviceId', auth, async (req, res) => {
  try {
    const readings = await Temperature.find({ deviceId: req.params.deviceId })
      .sort({ timestamp: -1 }).limit(1000).lean();
    if (!readings.length) return res.json({ avg: null, min: null, max: null, count: 0 });
    const temps = readings.map(r => r.temperature);
    const avg   = temps.reduce((a, b) => a + b, 0) / temps.length;
    res.json({ avg: +avg.toFixed(2), min: Math.min(...temps), max: Math.max(...temps), count: readings.length });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
