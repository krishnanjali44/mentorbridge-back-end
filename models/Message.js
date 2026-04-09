const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String, required: true },
  messageType: {
    type: String,
    enum: ['text', 'system', 'alert'],
    default: 'text',
  },
  status: {
    type: String,
    enum: ['sent', 'delivered', 'seen'],
    default: 'sent',
  },
  isRead: { type: Boolean, default: false },
  readAt: { type: Date },
  relatedAlert: { type: mongoose.Schema.Types.ObjectId, ref: 'Alert' },
  timestamp: { type: Date, default: Date.now },
}, { timestamps: false });

messageSchema.index({ sender: 1, receiver: 1, timestamp: -1 });

module.exports = mongoose.model('Message', messageSchema);
