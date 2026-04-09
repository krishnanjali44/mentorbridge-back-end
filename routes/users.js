const express = require('express');
const router  = express.Router();
const User    = require('../models/User');
const auth    = require('../middleware/auth');

// GET /api/users/profile
router.get('/profile', auth, async (req, res) => {
  res.json(req.user);
});

// PUT /api/users/profile  (name, avatar, phone, notificationSettings, emergencyContact, theme)
router.put('/profile', auth, async (req, res) => {
  try {
    const allowed = ['name', 'avatar', 'phone', 'notificationSettings', 'emergencyContact', 'theme'];
    const update  = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) update[k] = req.body[k]; });

    const user = await User.findByIdAndUpdate(req.user._id, update, { new: true, select: '-password' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/users/search?email=...&role=...
router.get('/search', auth, async (req, res) => {
  try {
    const { email, role, name } = req.query;
    const query = { _id: { $ne: req.user._id } };
    if (email) query.email = { $regex: email, $options: 'i' };
    if (name)  query.name  = { $regex: name,  $options: 'i' };
    if (role)  query.role  = role;

    const users = await User.find(query)
      .select('name email role isOnline lastSeen avatar')
      .limit(10);
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/users/:id  (public profile for connection requests)
router.get('/:id', auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('name email role isOnline lastSeen avatar');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
