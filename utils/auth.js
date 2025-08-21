const bcrypt = require("bcryptjs");
const { prisma } = require("../lib/prisma");

// Generate a random 6-digit OTP
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Hash OTP for storage
async function hashOTP(otp) {
  return await bcrypt.hash(otp, 10);
}

// Verify OTP
async function verifyOTP(plainOTP, hashedOTP) {
  return await bcrypt.compare(plainOTP, hashedOTP);
}

// Create OTP record in database
async function createOTPRecord(userId, channel, destination, otp) {
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry
  const codeHash = await hashOTP(otp);

  return await prisma.otpCode.create({
    data: {
      userId,
      channel,
      destination,
      codeHash,
      expiresAt,
      requestIp: null, // Can be added if needed
      requestId: null, // Can be added if needed
    },
  });
}

// Check if we're in development mode
const isDevelopment =
  process.env.NODE_ENV === "development" || process.env.MODE === "development";

// Send OTP (with development mode support)
function sendOTP(channel, destination, otp) {
  console.log(
    `[OTP Service] Sending OTP: ${otp} to ${destination} via ${channel}`
  );
  return {
    success: true,
    devMode: isDevelopment ? { otp } : undefined,
  };
}

module.exports = {
  generateOTP,
  verifyOTP,
  createOTPRecord,
  sendOTP,
  isDevelopment,
};
