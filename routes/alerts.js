const express = require('express');
const router = express.Router();
const Alert = require('../models/Alert');
const Device = require('../models/Device');
const Connection = require('../models/Connection');
const auth = require('../middleware/auth');

// GET /api/alerts - Get alerts for current user
router.get('/', auth, async (req, res) => {
  try {
    const { deviceId, type, severity, from, to, limit = 50 } = req.query;
    let query = {};

    if (req.user.role === 'wearer') {
      query.owner = req.user._id;
    } else {
      const connections = await Connection.find({ monitor: req.user._id, status: 'approved' });
      const wearerIds = connections.map(c => c.wearer);
      const devices = await Device.find({ owner: { $in: wearerIds } });
      query.device = { $in: devices.map(d => d._id) };
    }

    if (deviceId) query.deviceId = deviceId;
    if (type) query.type = type;
    if (severity) query.severity = severity;
    if (from || to) {
      query.timestamp = {};
      if (from) query.timestamp.$gte = new Date(from);
      if (to) query.timestamp.$lte = new Date(to);
    }

    const alerts = await Alert.find(query)
      .populate('device', 'name userType deviceId')
      .sort({ timestamp: -1 })
      .limit(parseInt(limit));

    res.json(alerts);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/alerts/:id/resolve
router.put('/:id/resolve', auth, async (req, res) => {
  try {
    const alert = await Alert.findByIdAndUpdate(
      req.params.id,
      { isResolved: true, resolvedAt: new Date() },
      { new: true }
    );
    res.json(alert);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/alerts/count - Unresolved alert count
router.get('/count', auth, async (req, res) => {
  try {
    let query = { isResolved: false };
    if (req.user.role === 'wearer') {
      query.owner = req.user._id;
    } else {
      const connections = await Connection.find({ monitor: req.user._id, status: 'approved' });
      const wearerIds = connections.map(c => c.wearer);
      const devices = await Device.find({ owner: { $in: wearerIds } });
      query.device = { $in: devices.map(d => d._id) };
    }
    const count = await Alert.countDocuments(query);
    res.json({ count });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
