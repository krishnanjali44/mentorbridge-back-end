const express    = require('express');
const router     = express.Router();
const Connection = require('../models/Connection');
const User       = require('../models/User');
const auth       = require('../middleware/auth');

// GET /api/connections
router.get('/', auth, async (req, res) => {
  try {
    let connections;
    if (req.user.role === 'wearer') {
      connections = await Connection.find({ wearer: req.user._id })
        .populate('monitor', 'name email isOnline lastSeen avatar');
    } else {
      connections = await Connection.find({ monitor: req.user._id })
        .populate('wearer', 'name email isOnline lastSeen avatar');
    }
    res.json(connections);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/connections/request  — by email OR userId
router.post('/request', auth, async (req, res) => {
  try {
    if (req.user.role !== 'monitor')
      return res.status(403).json({ message: 'Only monitors can send requests' });

    const { wearerEmail, wearerId, message } = req.body;

    // Support lookup by either email or user ID (request 2)
    let wearer;
    if (wearerId) {
      wearer = await User.findOne({ _id: wearerId, role: 'wearer' });
    } else if (wearerEmail) {
      wearer = await User.findOne({ email: wearerEmail, role: 'wearer' });
    }

    if (!wearer)
      return res.status(404).json({ message: 'Wearer not found with that email or ID' });
    if (wearer._id.equals(req.user._id))
      return res.status(400).json({ message: 'Cannot connect to yourself' });

    const existing = await Connection.findOne({ wearer: wearer._id, monitor: req.user._id });
    if (existing)
      return res.status(409).json({ message: `Request already ${existing.status}` });

    const connection = new Connection({ wearer: wearer._id, monitor: req.user._id, message });
    await connection.save();
    await connection.populate('monitor', 'name email avatar');
    await connection.populate('wearer',  'name email avatar');

    const io = req.app.get('io');
    if (io) {
      io.to(`user_${wearer._id}`).emit('connection_request', {
        connection,
        from: { _id: req.user._id, name: req.user.name, email: req.user.email },
      });
    }

    res.status(201).json(connection);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/connections/:id/respond
router.put('/:id/respond', auth, async (req, res) => {
  try {
    if (req.user.role !== 'wearer')
      return res.status(403).json({ message: 'Only wearers can respond to requests' });

    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status))
      return res.status(400).json({ message: 'Status must be approved or rejected' });

    const connection = await Connection.findOneAndUpdate(
      { _id: req.params.id, wearer: req.user._id, status: 'pending' },
      { status, respondedAt: new Date() },
      { new: true }
    ).populate('monitor', 'name email avatar').populate('wearer', 'name email avatar');

    if (!connection) return res.status(404).json({ message: 'Connection not found' });

    const io = req.app.get('io');
    if (io) io.to(`user_${connection.monitor._id}`).emit('connection_response', { connection, status });

    res.json(connection);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/connections/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    await Connection.findOneAndDelete({
      _id: req.params.id,
      $or: [{ wearer: req.user._id }, { monitor: req.user._id }],
    });
    res.json({ message: 'Connection removed' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/connections/pending
router.get('/pending', auth, async (req, res) => {
  try {
    if (req.user.role !== 'wearer') return res.json([]);
    const pending = await Connection.find({ wearer: req.user._id, status: 'pending' })
      .populate('monitor', 'name email isOnline avatar');
    res.json(pending);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
