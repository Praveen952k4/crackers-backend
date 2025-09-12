// Load environment variables first
require("dotenv").config();

const {
  sendOrderConfirmationSms,
  sendSmsConfirmation,
  isTokenConfigured,
  getTokenStatusMessage,
} = require("./utils/verifynow");

// Test SMS confirmation functionality
async function testSmsConfirmation() {
  console.log("Testing SMS Confirmation Feature...\n");

  // Check token configuration first
  console.log("🔑 Checking VerifyNow Token Configuration...");
  console.log(`Status: ${getTokenStatusMessage()}`);

  if (!isTokenConfigured()) {
    console.log("\n❌ Cannot proceed with SMS testing.");
    console.log("📝 To fix this:");
    console.log("1. Copy .env.example to .env");
    console.log("2. Get your auth token from VerifyNow dashboard");
    console.log("3. Set VERIFYNOW_AUTH_TOKEN in your .env file");
    console.log("4. Restart the application");
    return;
  }

  console.log("✅ Token is configured!\n");

  // Test data
  const testOrderData = {
    customerName: "Harish V P",
    orderId: "ORD12345678",
    paymentMode: "COD",
    dropoffPoint: "Main Market Pickup Point",
    mobileNumber: "8248328432", // Replace with actual test number
    countryCode: "91",
  };

  console.log("Test Order Data:");
  console.log(JSON.stringify(testOrderData, null, 2));
  console.log("\n");

  try {
    // Test order confirmation SMS
    console.log("Sending order confirmation SMS...");
    const result = await sendOrderConfirmationSms(testOrderData);

    if (result.success) {
      console.log("✅ SMS sent successfully!");
      console.log("Response:", JSON.stringify(result, null, 2));
    } else {
      console.log("❌ SMS failed to send:");
      console.log("Error:", result.message);
    }
  } catch (error) {
    console.error("❌ Error:", error.message);
  }

  console.log("\n" + "=".repeat(50));
  console.log("Testing custom SMS message...\n");
}

// Run the test if called directly
if (require.main === module) {
  testSmsConfirmation();
}

module.exports = { testSmsConfirmation };
