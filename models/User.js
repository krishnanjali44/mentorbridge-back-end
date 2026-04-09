const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name:     { type: String, required: true, trim: true },
  email:    { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  role:     { type: String, enum: ['wearer', 'monitor'], required: true },
  avatar:   { type: String, default: '' },
  phone:    { type: String, default: '' },
  isOnline: { type: Boolean, default: false },
  lastSeen: { type: Date, default: Date.now },
  notificationSettings: {
    email: { type: Boolean, default: true },
    push:  { type: Boolean, default: true },
    sound: { type: Boolean, default: true },
    sms:   { type: Boolean, default: false },
    call:  { type: Boolean, default: false },
  },
  emergencyContact: {
    name:  { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
  },
  theme: {
    color:      { type: String, default: 'teal' },
    mode:       { type: String, default: 'dark' },
    accentGlow: { type: Boolean, default: true },
  },
}, { timestamps: true });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
