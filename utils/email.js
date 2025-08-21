const nodemailer = require("nodemailer");

// Create transporter with promise-based verification
async function createTransporter() {
  if (
    !process.env.SMTP_HOST ||
    !process.env.SMTP_USER ||
    !process.env.SMTP_PASS
  ) {
    console.log(
      "Email configuration not found, email features will be disabled"
    );
    return null;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: 465, // Using 465 for SSL
    secure: true, // Using SSL
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  // Verify SMTP connection configuration
  await new Promise((resolve, reject) => {
    transporter.verify(function (error, success) {
      if (error) {
        console.error("SMTP Connection Error:", error);
        reject(error);
      } else {
        console.log("SMTP Server is ready to take messages");
        resolve(success);
      }
    });
  });

  return transporter;
}

// Send email with promise-based approach
async function sendEmail({ to, subject, html }) {
  try {
    const transporter = await createTransporter();
    if (!transporter) return false;

    const mailOptions = {
      from: {
        name: process.env.SMTP_FROM_NAME || "CrackersCraze",
        address: process.env.SMTP_USER,
      },
      to,
      subject,
      html,
    };

    // Send mail with explicit promise resolution
    const info = await new Promise((resolve, reject) => {
      transporter.sendMail(mailOptions, (err, info) => {
        if (err) {
          console.error("Mail Send Error:", err);
          reject(err);
        } else {
          resolve(info);
        }
      });
    });

    console.log("Email sent successfully:", info.messageId);
    return true;
  } catch (error) {
    console.error("Email sending failed:", error);
    return false;
  }
}

// Generate OTP email content
function generateOTPEmailContent(otp) {
  return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Your Login OTP</h2>
            <p>Hello,</p>
            <p>Your OTP for login is:</p>
            <div style="background-color: #f4f4f4; padding: 15px; text-align: center; font-size: 24px; letter-spacing: 5px; margin: 20px 0;">
                <strong>${otp}</strong>
            </div>
            <p>This OTP will expire in 10 minutes.</p>
            <p>If you didn't request this OTP, please ignore this email.</p>
            <p>Best regards,<br>CrackersCraze Team</p>
        </div>
    `;
}

module.exports = {
  sendEmail,
  generateOTPEmailContent,
};
