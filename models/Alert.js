const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  device: { type: mongoose.Schema.Types.ObjectId, ref: 'Device', required: true },
  deviceId: { type: String, required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    enum: ['high', 'low', 'emergency_high', 'emergency_low', 'ml_risk', 'prolonged_high', 'prolonged_low'],
    required: true,
  },
  temperature: { type: Number, required: true },
  message: { type: String, required: true },
  suggestion: { type: String, default: '' },
  userType: { type: String },
  severity: {
    type: String,
    enum: ['critical', 'warning', 'info'],
    default: 'warning',
  },
  isResolved: { type: Boolean, default: false },
  resolvedAt: { type: Date },
  emailSent: { type: Boolean, default: false },
  callTriggered: { type: Boolean, default: false },
  timestamp: { type: Date, default: Date.now },
}, { timestamps: false });

alertSchema.index({ device: 1, timestamp: -1 });
alertSchema.index({ owner: 1, timestamp: -1 });

module.exports = mongoose.model('Alert', alertSchema);
