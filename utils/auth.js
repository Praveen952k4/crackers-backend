const bcrypt = require("bcryptjs");
const { prisma } = require("../lib/prisma");
const { sendEmail, generateOTPEmailContent } = require("./email");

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
      verificationId: null, // For email OTP, this is null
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
async function sendOTP(channel, destination, otp) {
  // Always log in development mode
  if (isDevelopment) {
    console.log(
      `[OTP Service] Sending OTP: ${otp} to ${destination} via ${channel}`
    );
  }

  let success = true;

  // If it's email and SMTP is configured, send actual email
  // if (channel === "email") {
  //   const emailContent = generateOTPEmailContent(otp);
  //   success = await sendEmail({
  //     to: destination,
  //     subject: "CrackersCraze Login OTP",
  //     html: emailContent,
  //   });
  // } else if (channel === "phone") {
  //   // Phone OTP integration can be added here
  //   console.log("Phone OTP sending not implemented yet");
  // }

  return {
    success,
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
