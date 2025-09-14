const axios = require("axios");

const VERIFYNOW_BASE_URL = "https://cpaas.messagecentral.com/verification/v3";

// You should securely store and retrieve this token in production
const VERIFYNOW_AUTH_TOKEN = process.env.VERIFYNOW_AUTH_TOKEN;

/**
 * Check if VerifyNow token is configured
 * @returns {boolean}
 */
function isTokenConfigured() {
  return VERIFYNOW_AUTH_TOKEN && VERIFYNOW_AUTH_TOKEN !== "";
}

/**
 * Get token status message
 * @returns {string}
 */
function getTokenStatusMessage() {
  if (!VERIFYNOW_AUTH_TOKEN) {
    return "VERIFYNOW_AUTH_TOKEN environment variable is not set. Please set it in your .env file.";
  }
  if (VERIFYNOW_AUTH_TOKEN === "your_verifynow_auth_token_here") {
    return "VERIFYNOW_AUTH_TOKEN is set to placeholder value. Please update it with your actual token.";
  }
  return "Token is configured.";
}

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
  if (!isTokenConfigured()) {
    throw new Error(getTokenStatusMessage());
  }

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
  if (!isTokenConfigured()) {
    throw new Error(getTokenStatusMessage());
  }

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

/**
 * Send SMS confirmation message using VerifyNow
 * @param {string} countryCode - Country code (e.g., '91')
 * @param {string} mobileNumber - Mobile number
 * @param {string} message - Custom message to send
 * @param {string} senderId - Sender ID (default: 'VERIFY' - common default)
 * @param {string} messageType - Message type ('PROMOTIONAL', 'TRANSACTION', 'OTP')
 * @returns {Promise<{verificationId: string, mobileNumber: string, transactionId: string}>}
 */
async function sendSmsConfirmation({
  countryCode,
  mobileNumber,
  message,
  senderId = process.env.SMS_SENDER_ID || "UTOPIA",
  messageType = "TRANSACTION",
}) {
  if (!isTokenConfigured()) {
    throw new Error(getTokenStatusMessage());
  }

  const url = `${VERIFYNOW_BASE_URL}/send`;
  const params = {
    type: "SMS",
    countryCode,
    mobileNumber,
    flowType: "SMS",
    senderId,
    message,
    messageType,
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
        transactionId: response.data.data.transactionId,
      };
    } else {
      throw new Error(response.data.message || "Failed to send SMS");
    }
  } catch (err) {
    throw new Error(err.response?.data?.message || err.message);
  }
}

/**
 * Send order confirmation SMS
 * @param {Object} orderData - Order details
 * @param {string} orderData.customerName - Customer's name
 * @param {string} orderData.orderId - Order ID
 * @param {string} orderData.paymentMode - Payment mode (COD/UPI)
 * @param {string} orderData.dropoffPoint - Dropoff point name
 * @param {string} orderData.mobileNumber - Customer's mobile number
 * @param {string} orderData.countryCode - Country code (default: '91')
 * @returns {Promise<{success: boolean, message: string, data?: Object}>}
 */
async function sendOrderConfirmationSms({
  customerName,
  orderId,
  paymentMode,
  dropoffPoint,
  mobileNumber,
  countryCode = "91",
}) {
  try {
    const message = `Dear ${customerName}, your order ${orderId} has been successfully placed! Payment: ${paymentMode}. Pickup: ${dropoffPoint}. Expected delivery: 4-5 days. Thank you! - CrackerCraze`;

    const result = await sendSmsConfirmation({
      countryCode,
      mobileNumber,
      message,
      senderId: process.env.SMS_SENDER_ID || "VERIFY",
      messageType: "TRANSACTION",
    });

    return {
      success: true,
      message: "Order confirmation SMS sent successfully",
      data: result,
    };
  } catch (error) {
    console.error("Error sending order confirmation SMS:", error);
    return {
      success: false,
      message: `Failed to send SMS: ${error.message}`,
    };
  }
}

/**
 * Parse full phone number into country code and mobile number
 * @param {string} fullPhoneNumber - Full phone number (e.g., '+911234567890' or '911234567890')
 * @returns {{countryCode: string, mobileNumber: string}}
 */
function parsePhoneNumber(fullPhoneNumber) {
  // Remove any non-numeric characters except +
  let cleaned = fullPhoneNumber.replace(/[^\d+]/g, "");

  // Remove + if present
  if (cleaned.startsWith("+")) {
    cleaned = cleaned.substring(1);
  }

  // Default to India (91) if no country code detected
  let countryCode = "91";
  let mobileNumber = cleaned;

  // Common country code patterns
  if (cleaned.startsWith("91") && cleaned.length === 12) {
    // India: +91 followed by 10 digits
    countryCode = "91";
    mobileNumber = cleaned.substring(2);
  } else if (cleaned.startsWith("1") && cleaned.length === 11) {
    // US/Canada: +1 followed by 10 digits
    countryCode = "1";
    mobileNumber = cleaned.substring(1);
  } else if (cleaned.length === 10) {
    // Assume it's a local number without country code (default to India)
    countryCode = "91";
    mobileNumber = cleaned;
  }

  return { countryCode, mobileNumber };
}

/**
 * Send OTP to a phone number (wrapper that handles full phone numbers)
 * @param {string} phoneNumber - Full phone number with or without country code
 * @param {string} channel - 'sms' or 'whatsapp'
 * @param {number} otpLength - Optional, default 4
 * @returns {Promise<{success: boolean, verificationId?: string, mobileNumber?: string, error?: string}>}
 */
async function sendOtpToPhone({ phoneNumber, channel = "sms", otpLength = 4 }) {
  try {
    const { countryCode, mobileNumber } = parsePhoneNumber(phoneNumber);
    const flowType = channel.toUpperCase() === "WHATSAPP" ? "WHATSAPP" : "SMS";

    const result = await sendOtpVerifyNow({
      countryCode,
      mobileNumber,
      flowType,
      otpLength,
    });

    return {
      success: true,
      verificationId: result.verificationId,
      mobileNumber: result.mobileNumber,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

module.exports = {
  sendOtpVerifyNow,
  validateOtpVerifyNow,
  sendSmsConfirmation,
  sendOrderConfirmationSms,
  sendOtpToPhone,
  parsePhoneNumber,
  isTokenConfigured,
  getTokenStatusMessage,
};
