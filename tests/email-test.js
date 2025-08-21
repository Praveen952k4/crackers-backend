require("dotenv").config();
const { sendEmail, generateOTPEmailContent } = require("../utils/email");
const { generateOTP } = require("../utils/auth");

async function testEmailFunctionality() {
  console.log("Starting email functionality test...");
  console.log("----------------------------------------");

  // 1. Check environment variables
  console.log("1. Checking SMTP Configuration:");
  console.log(`SMTP_HOST: ${process.env.SMTP_HOST ? "✓ Set" : "✗ Missing"}`);
  console.log(`SMTP_PORT: ${process.env.SMTP_PORT ? "✓ Set" : "✗ Missing"}`);
  console.log(`SMTP_USER: ${process.env.SMTP_USER ? "✓ Set" : "✗ Missing"}`);
  console.log(`SMTP_PASS: ${process.env.SMTP_PASS ? "✓ Set" : "✗ Missing"}`);
  console.log(`SMTP_FROM: ${process.env.SMTP_FROM ? "✓ Set" : "✗ Missing"}`);
  console.log("----------------------------------------");

  // 2. Generate test OTP
  const testOTP = generateOTP();
  console.log("2. Generated Test OTP:", testOTP);
  console.log("----------------------------------------");

  // 3. Test email sending
  console.log("3. Testing email sending...");

  // Replace with your test email address
  const testEmail = process.env.TEST_EMAIL || "your-test-email@example.com";

  try {
    const emailContent = generateOTPEmailContent(testOTP);
    console.log(`Attempting to send test email to: ${testEmail}`);

    const result = await sendEmail({
      to: testEmail,
      subject: "CrackersCraze OTP Login",
      html: emailContent,
    });

    if (result) {
      console.log("✓ Email sent successfully!");
    } else {
      console.log("✗ Email sending failed. Check your SMTP configuration.");
    }
  } catch (error) {
    console.error("✗ Error during email test:", error.message);
  }

  console.log("----------------------------------------");
  console.log("Test completed.");
}

// Run the test
testEmailFunctionality().catch(console.error);
