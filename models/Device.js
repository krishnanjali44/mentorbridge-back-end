const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
  deviceId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userType: {
    type: String,
    enum: ['infant', 'elderly', 'worker', 'military', 'general'],
    default: 'general',
  },
  isActive: { type: Boolean, default: true },
  lastTemperature: { type: Number, default: null },
  lastReading: { type: Date, default: null },
  batteryLevel: { type: Number, default: 100 },
  location: { type: String, default: '' },
  description: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('Device', deviceSchema);
