const axios = require("axios");

// Configuration
const BASE_URL = "http://localhost:3000/api"; // Update this to your server URL
const TEST_MOBILE_NUMBER = "8248328432"; // Replace with actual test number for testing

// Test scenarios
const testScenarios = [
  {
    name: "COD Order Confirmation",
    data: {
      customerName: "Rajesh Kumar",
      orderId: "ORD12345678",
      paymentMode: "COD",
      dropoffPoint: "MG Road Pickup Center",
      mobileNumber: TEST_MOBILE_NUMBER,
    },
  },
  {
    name: "UPI Order Confirmation",
    data: {
      customerName: "Priya Sharma",
      orderId: "ORD87654321",
      paymentMode: "UPI",
      dropoffPoint: "City Mall Collection Point",
      mobileNumber: TEST_MOBILE_NUMBER,
    },
  },
  {
    name: "Order with Long Name",
    data: {
      customerName: "Srinivasa Ramanujam Venkatesh",
      orderId: "ORD11223344",
      paymentMode: "COD",
      dropoffPoint: "Electronics City Metro Station Pickup",
      mobileNumber: TEST_MOBILE_NUMBER,
    },
  },
];

// Admin test scenarios
const adminTestScenarios = [
  {
    name: "Promotional Message",
    data: {
      mobileNumber: TEST_MOBILE_NUMBER,
      message:
        "🎆 Diwali Special! Get 20% off on all crackers. Use code DIWALI20. Valid till 31st Oct. Shop now at CrackerCraze! 🎆",
      messageType: "PROMOTIONAL",
    },
  },
  {
    name: "Order Status Update",
    data: {
      mobileNumber: TEST_MOBILE_NUMBER,
      message:
        "Your order ORD12345678 is ready for pickup at MG Road Center. Please collect by 6 PM today. - CrackerCraze",
      messageType: "TRANSACTION",
    },
  },
  {
    name: "Delivery Notification",
    data: {
      mobileNumber: TEST_MOBILE_NUMBER,
      message:
        "Good news! Your order ORD12345678 has been delivered successfully. Thank you for choosing CrackerCraze!",
      messageType: "TRANSACTION",
    },
  },
];

// Helper function to make API calls
async function makeApiCall(endpoint, data, token = null) {
  try {
    const headers = {
      "Content-Type": "application/json",
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await axios.post(`${BASE_URL}${endpoint}`, data, {
      headers,
      timeout: 10000,
    });

    return {
      success: true,
      data: response.data,
      status: response.status,
    };
  } catch (error) {
    return {
      success: false,
      error: error.response?.data || error.message,
      status: error.response?.status,
    };
  }
}

// Test customer SMS endpoints
async function testCustomerSms(token) {
  console.log("🧪 Testing Customer SMS Endpoints...\n");

  for (const scenario of testScenarios) {
    console.log(`📱 Testing: ${scenario.name}`);
    console.log(`   Data: ${JSON.stringify(scenario.data, null, 2)}`);

    const result = await makeApiCall(
      "/customer/orders/test-sms",
      scenario.data,
      token
    );

    if (result.success) {
      console.log(`   ✅ Success: ${result.data.message}`);
      if (result.data.smsResult?.success) {
        console.log(`   📲 SMS Status: ${result.data.smsResult.message}`);
      }
    } else {
      console.log(`   ❌ Failed: ${JSON.stringify(result.error, null, 2)}`);
    }
    console.log("");
  }
}

// Test admin SMS endpoints
async function testAdminSms(token) {
  console.log("👑 Testing Admin SMS Endpoints...\n");

  for (const scenario of adminTestScenarios) {
    console.log(`📱 Testing: ${scenario.name}`);
    console.log(`   Message: "${scenario.data.message}"`);

    const result = await makeApiCall(
      "/admin/dashboard/test-sms",
      scenario.data,
      token
    );

    if (result.success) {
      console.log(`   ✅ Success: ${result.data.message}`);
    } else {
      console.log(`   ❌ Failed: ${JSON.stringify(result.error, null, 2)}`);
    }
    console.log("");
  }
}

// Main test function
async function runSmsTests() {
  console.log("🚀 CrackerCraze SMS Testing Suite\n");
  console.log("=" + "=".repeat(50) + "\n");

  // Note: In a real scenario, you would need to get actual auth tokens
  const customerToken =
    process.env.TEST_CUSTOMER_TOKEN || "your-customer-token-here";
  const adminToken = process.env.TEST_ADMIN_TOKEN || "your-admin-token-here";

  if (customerToken === "your-customer-token-here") {
    console.log(
      "⚠️  Warning: Using placeholder customer token. Set TEST_CUSTOMER_TOKEN environment variable for actual testing."
    );
  }

  if (adminToken === "your-admin-token-here") {
    console.log(
      "⚠️  Warning: Using placeholder admin token. Set TEST_ADMIN_TOKEN environment variable for actual testing."
    );
  }

  console.log(`📞 Test Mobile Number: ${TEST_MOBILE_NUMBER}`);
  console.log(`🌐 Base URL: ${BASE_URL}\n`);

  // Test customer endpoints
  await testCustomerSms(customerToken);

  console.log("=" + "=".repeat(50) + "\n");

  // Test admin endpoints
  await testAdminSms(adminToken);

  console.log("=" + "=".repeat(50));
  console.log("🏁 SMS Testing Complete!");
  console.log("\n💡 Tips:");
  console.log("- Check your phone for SMS messages");
  console.log("- Verify VERIFYNOW_AUTH_TOKEN is set in environment");
  console.log("- Update TEST_MOBILE_NUMBER with a real number for testing");
  console.log(
    "- Set TEST_CUSTOMER_TOKEN and TEST_ADMIN_TOKEN for authenticated testing"
  );
}

// Export for use in other files
module.exports = {
  testCustomerSms,
  testAdminSms,
  runSmsTests,
  testScenarios,
  adminTestScenarios,
};

// Run tests if called directly
if (require.main === module) {
  runSmsTests().catch(console.error);
}
