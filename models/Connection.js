const mongoose = require('mongoose');

const connectionSchema = new mongoose.Schema({
  wearer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'revoked'],
    default: 'pending',
  },
  requestedAt: { type: Date, default: Date.now },
  respondedAt: { type: Date },
  message: { type: String, default: '' },
}, { timestamps: true });

connectionSchema.index({ wearer: 1, monitor: 1 }, { unique: true });

module.exports = mongoose.model('Connection', connectionSchema);
