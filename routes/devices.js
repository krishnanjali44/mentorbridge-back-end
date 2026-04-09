const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const Device = require('../models/Device');
const Connection = require('../models/Connection');
const auth = require('../middleware/auth');

// GET /api/devices - Get my devices (wearer) or accessible devices (monitor)
router.get('/', auth, async (req, res) => {
  try {
    if (req.user.role === 'wearer') {
      const devices = await Device.find({ owner: req.user._id }).populate('owner', 'name email');
      return res.json(devices);
    }
    // Monitor: get devices of approved wearers
    const connections = await Connection.find({ monitor: req.user._id, status: 'approved' });
    const wearerIds = connections.map(c => c.wearer);
    const devices = await Device.find({ owner: { $in: wearerIds }, isActive: true })
      .populate('owner', 'name email');
    res.json(devices);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/devices - Add device (wearer only)
router.post('/', auth, async (req, res) => {
  try {
    if (req.user.role !== 'wearer') {
      return res.status(403).json({ message: 'Only wearers can add devices' });
    }
    const { name, userType, location, description } = req.body;
    const device = new Device({
      deviceId: uuidv4(),
      name,
      owner: req.user._id,
      userType: userType || 'general',
      location,
      description,
    });
    await device.save();
    res.status(201).json(device);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/devices/:id - Update device
router.put('/:id', auth, async (req, res) => {
  try {
    const device = await Device.findOne({ _id: req.params.id, owner: req.user._id });
    if (!device) return res.status(404).json({ message: 'Device not found' });
    Object.assign(device, req.body);
    await device.save();
    res.json(device);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/devices/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    await Device.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    res.json({ message: 'Device deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/devices/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const device = await Device.findById(req.params.id).populate('owner', 'name email');
    if (!device) return res.status(404).json({ message: 'Device not found' });
    res.json(device);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
