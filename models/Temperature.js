const mongoose = require('mongoose');

const temperatureSchema = new mongoose.Schema({
  device: { type: mongoose.Schema.Types.ObjectId, ref: 'Device', required: true },
  deviceId: { type: String, required: true },
  temperature: { type: Number, required: true },
  status: {
    type: String,
    enum: ['normal', 'high', 'low', 'emergency_high', 'emergency_low'],
    default: 'normal',
  },
  rateOfChange: { type: Number, default: 0 }, // degrees per minute
  timestamp: { type: Date, default: Date.now },
}, { timestamps: false });

temperatureSchema.index({ device: 1, timestamp: -1 });
temperatureSchema.index({ deviceId: 1, timestamp: -1 });

module.exports = mongoose.model('Temperature', temperatureSchema);
