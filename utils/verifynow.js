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

module.exports = {
  sendOtpVerifyNow,
  validateOtpVerifyNow,
  sendSmsConfirmation,
  sendOrderConfirmationSms,
  isTokenConfigured,
  getTokenStatusMessage,
};
