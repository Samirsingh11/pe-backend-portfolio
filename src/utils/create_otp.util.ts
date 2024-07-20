// import crypto from 'crypto';
const crypto = require('crypto');

export function generateOTP() {
  const otp = crypto.randomInt(0, 10000);
  return otp.toString().padEnd(4, '0');
}
