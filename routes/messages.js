const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const Connection = require('../models/Connection');
const auth = require('../middleware/auth');

// Check if two users are connected
async function areConnected(user1Id, user2Id) {
  const connection = await Connection.findOne({
    $or: [
      { wearer: user1Id, monitor: user2Id, status: 'approved' },
      { wearer: user2Id, monitor: user1Id, status: 'approved' },
    ],
  });
  return !!connection;
}

// GET /api/messages/conversations - Get conversation list
router.get('/conversations', auth, async (req, res) => {
  try {
    const userId = req.user._id;
    
    // Get all unique conversation partners
    const messages = await Message.find({
      $or: [{ sender: userId }, { receiver: userId }],
    })
      .sort({ timestamp: -1 })
      .populate('sender', 'name email isOnline lastSeen')
      .populate('receiver', 'name email isOnline lastSeen');

    const conversationsMap = new Map();
    for (const msg of messages) {
      const partnerId = msg.sender._id.equals(userId) ? msg.receiver._id.toString() : msg.sender._id.toString();
      const partner = msg.sender._id.equals(userId) ? msg.receiver : msg.sender;
      
      if (!conversationsMap.has(partnerId)) {
        const unreadCount = await Message.countDocuments({
          sender: partner._id,
          receiver: userId,
          isRead: false,
        });
        conversationsMap.set(partnerId, {
          partner,
          lastMessage: msg,
          unreadCount,
        });
      }
    }

    res.json(Array.from(conversationsMap.values()));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/messages/:userId - Get messages with a specific user
router.get('/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    const myId = req.user._id;

    const connected = await areConnected(myId, userId);
    if (!connected) return res.status(403).json({ message: 'Not connected with this user' });

    const messages = await Message.find({
      $or: [
        { sender: myId, receiver: userId },
        { sender: userId, receiver: myId },
      ],
    })
      .sort({ timestamp: 1 })
      .populate('sender', 'name email')
      .populate('receiver', 'name email');

    // Mark as read
    await Message.updateMany(
      { sender: userId, receiver: myId, isRead: false },
      { isRead: true, status: 'seen', readAt: new Date() }
    );

    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/messages - Send a message
router.post('/', auth, async (req, res) => {
  try {
    const { receiverId, content, messageType = 'text' } = req.body;
    
    const connected = await areConnected(req.user._id, receiverId);
    if (!connected && messageType !== 'system') {
      return res.status(403).json({ message: 'Not connected with this user' });
    }

    const message = new Message({
      sender: req.user._id,
      receiver: receiverId,
      content,
      messageType,
    });
    await message.save();
    await message.populate('sender', 'name email');
    await message.populate('receiver', 'name email');

    const io = req.app.get('io');
    if (io) {
      io.to(`user_${receiverId}`).emit('new_message', message);
      io.to(`user_${req.user._id}`).emit('message_sent', message);
    }

    res.status(201).json(message);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/messages/unread/count
router.get('/unread/count', auth, async (req, res) => {
  try {
    const count = await Message.countDocuments({ receiver: req.user._id, isRead: false });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
