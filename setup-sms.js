const fs = require("fs");
const path = require("path");

console.log("🚀 CrackerCraze SMS Setup Helper\n");

// Check if .env file exists
const envPath = path.join(__dirname, ".env");
const envExamplePath = path.join(__dirname, ".env.example");

if (!fs.existsSync(envPath)) {
  console.log("📄 .env file not found. Creating from .env.example...");

  if (fs.existsSync(envExamplePath)) {
    fs.copyFileSync(envExamplePath, envPath);
    console.log("✅ .env file created successfully!");
  } else {
    console.log("❌ .env.example not found. Creating basic .env file...");
    const basicEnv = `# VerifyNow SMS Service Configuration
VERIFYNOW_AUTH_TOKEN=your_verifynow_auth_token_here

# Database Configuration
DATABASE_URL="your_database_url_here"

# JWT Secret
JWT_SECRET="your_jwt_secret_here"
`;
    fs.writeFileSync(envPath, basicEnv);
    console.log("✅ Basic .env file created!");
  }
} else {
  console.log("✅ .env file already exists.");
}

// Check current token status
console.log("\n🔑 Checking VerifyNow Token Configuration...");

// Load environment variables
require("dotenv").config();

const {
  isTokenConfigured,
  getTokenStatusMessage,
} = require("./utils/verifynow");

console.log(`Status: ${getTokenStatusMessage()}`);

if (!isTokenConfigured()) {
  console.log("\n📝 Next Steps:");
  console.log("1. Sign up/Login to VerifyNow Message Central");
  console.log("2. Go to your dashboard and generate an auth token");
  console.log("3. Open the .env file in your editor");
  console.log(
    '4. Replace "your_verifynow_auth_token_here" with your actual token'
  );
  console.log("5. Save the file and run the test again");
  console.log("\n💡 Your .env file is located at:", envPath);
} else {
  console.log("\n✅ Token is properly configured!");
  console.log("🧪 You can now run: npm run test:sms");
}

console.log("\n📚 Documentation:");
console.log("- SMS Feature Guide: ./docs/SMS_CONFIRMATION_FEATURE.md");
console.log("- Quick Start: ./SMS_QUICK_START.md");
