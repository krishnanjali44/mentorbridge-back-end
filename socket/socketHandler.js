const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');

const JWT_SECRET = process.env.JWT_SECRET || 'smart_temp_secret_2024';
const onlineUsers = new Map(); // userId -> socketId

module.exports = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) return next(new Error('No token'));
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await User.findById(decoded.userId).select('-password');
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Auth error'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();
    
    // Join personal room
    socket.join(`user_${userId}`);
    onlineUsers.set(userId, socket.id);
    
    // Update online status
    await User.findByIdAndUpdate(userId, { isOnline: true });
    io.emit('user_status', { userId, isOnline: true });

    console.log(`✅ ${socket.user.name} connected (${socket.id})`);

    // Handle typing indicator
    socket.on('typing_start', ({ toUserId }) => {
      io.to(`user_${toUserId}`).emit('user_typing', {
        userId,
        userName: socket.user.name,
        isTyping: true,
      });
    });

    socket.on('typing_stop', ({ toUserId }) => {
      io.to(`user_${toUserId}`).emit('user_typing', {
        userId,
        userName: socket.user.name,
        isTyping: false,
      });
    });

    // Handle message seen
    socket.on('message_seen', async ({ messageId, senderId }) => {
      try {
        await Message.findByIdAndUpdate(messageId, { status: 'seen', isRead: true, readAt: new Date() });
        io.to(`user_${senderId}`).emit('message_status_update', { messageId, status: 'seen' });
      } catch (err) {
        console.error('message_seen error:', err);
      }
    });

    // Handle joining device room for real-time updates
    socket.on('join_device_room', ({ deviceId }) => {
      socket.join(`device_${deviceId}`);
    });

    socket.on('leave_device_room', ({ deviceId }) => {
      socket.leave(`device_${deviceId}`);
    });

    // Ping for keep-alive
    socket.on('ping', () => {
      socket.emit('pong');
    });

    // Disconnect
    socket.on('disconnect', async () => {
      onlineUsers.delete(userId);
      await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
      io.emit('user_status', { userId, isOnline: false });
      console.log(`❌ ${socket.user.name} disconnected`);
    });
  });
};
