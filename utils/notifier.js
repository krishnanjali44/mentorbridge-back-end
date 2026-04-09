/**
 * Emergency Notifier — SMS / Call / Email simulation
 * In production, wire up Twilio + Nodemailer here.
 * For now we log to console and return a status object.
 */

async function sendEmergencyNotifications({ user, device, temperature, alertType, suggestion }) {
  const results = { sms: false, call: false, email: false };

  const isSevere = alertType === 'emergency_high' || alertType === 'emergency_low';

  // ── Email (simulated) ──────────────────────────────────────────────
  if (user.notificationSettings?.email && user.email) {
    console.log(`📧 [EMAIL] To: ${user.email} | Device: ${device.name} | Temp: ${temperature}°C | ${alertType}`);
    // TODO: replace with nodemailer
    // await transporter.sendMail({ to: user.email, subject: `🚨 Emergency Alert: ${device.name}`, html: ... })
    results.email = true;
  }

  // ── SMS (simulated / Twilio) ───────────────────────────────────────
  const phone = user.phone || user.emergencyContact?.phone;
  if (isSevere && user.notificationSettings?.sms && phone) {
    console.log(`📱 [SMS]   To: ${phone} | ${temperature}°C on ${device.name} — ${suggestion.slice(0, 100)}`);
    // TODO: replace with Twilio
    // await twilioClient.messages.create({ to: phone, from: process.env.TWILIO_FROM, body: `...` })
    results.sms = true;
  }

  // ── Call (simulated / Twilio voice) ───────────────────────────────
  if (isSevere && user.notificationSettings?.call && phone) {
    console.log(`📞 [CALL]  To: ${phone} | EMERGENCY: ${alertType} on ${device.name}`);
    // TODO: replace with Twilio TwiML call
    results.call = true;
  }

  return results;
}

module.exports = { sendEmergencyNotifications };
