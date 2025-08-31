const axios = require("axios");

const VERIFYNOW_BASE_URL = "https://cpaas.messagecentral.com/verification/v3";

// You should securely store and retrieve this token in production
const VERIFYNOW_AUTH_TOKEN = process.env.VERIFYNOW_AUTH_TOKEN;

/**
 * Send OTP to a mobile number using VerifyNow
 * @param {string} countryCode - Country code (e.g., '91')
 * @param {string} mobileNumber - Mobile number
 * @param {string} flowType - 'SMS' or 'WHATSAPP'
 * @param {number} otpLength - Optional, default 4
 * @returns {Promise<{verificationId: string, mobileNumber: string}>}
 */
async function sendOtpVerifyNow({
  countryCode,
  mobileNumber,
  flowType = "SMS",
  otpLength = 4,
}) {
  const url = `${VERIFYNOW_BASE_URL}/send`;
  const params = {
    countryCode,
    mobileNumber,
    flowType,
    otpLength,
  };
  try {
    const response = await axios.post(url, null, {
      params,
      headers: {
        authToken: VERIFYNOW_AUTH_TOKEN,
      },
    });
    if (response.data.responseCode === 200 && response.data.data) {
      return {
        verificationId: response.data.data.verificationId,
        mobileNumber: response.data.data.mobileNumber,
      };
    } else {
      throw new Error(response.data.message || "Failed to send OTP");
    }
  } catch (err) {
    throw new Error(err.response?.data?.message || err.message);
  }
}

/**
 * Validate OTP using VerifyNow
 * @param {string} verificationId - ID from sendOtpVerifyNow
 * @param {string} code - OTP code
 * @returns {Promise<boolean>} - true if verified
 */
async function validateOtpVerifyNow({ verificationId, code }) {
  const url = `${VERIFYNOW_BASE_URL}/validateOtp`;
  const params = {
    verificationId,
    code,
  };
  try {
    const response = await axios.get(url, {
      params,
      headers: {
        authToken: VERIFYNOW_AUTH_TOKEN,
      },
    });
    if (
      response.data.responseCode === 200 &&
      response.data.data?.verificationStatus === "VERIFICATION_COMPLETED"
    ) {
      return true;
    } else {
      return false;
    }
  } catch (err) {
    throw new Error(err.response?.data?.message || err.message);
  }
}

module.exports = {
  sendOtpVerifyNow,
  validateOtpVerifyNow,
};
