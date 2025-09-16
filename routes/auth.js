const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { prisma } = require("../lib/prisma");
const {
  generateOTP,
  verifyOTP,
  createOTPRecord,
  sendOTP,
} = require("../utils/auth");
const {
  sendOtpVerifyNow,
  validateOtpVerifyNow,
  sendOtpToPhone,
} = require("../utils/verifynow");

const router = express.Router();

// Customer Registration - Step 1: Send OTP
router.post("/customer/register", async (req, res) => {
  try {
    const { name, phoneNumber } = req.body;

    // Validate required fields
    if (!name || !phoneNumber) {
      return res.status(400).json({
        message: "Name and phone number are required",
      });
    }

    // Validate phone number format (basic validation)
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    if (!phoneRegex.test(phoneNumber.replace(/\s/g, ""))) {
      return res.status(400).json({
        message: "Invalid phone number format",
      });
    }

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        phoneNumber: phoneNumber.trim(),
      },
    });

    if (existingUser) {
      // If user exists but is not fully registered, allow re-registration
      if (!existingUser.isFullyRegistered && existingUser.role === "customer") {
        // Delete the incomplete registration and allow new registration
        try {
          await prisma.$transaction(async (prisma) => {
            // Delete associated OTP codes
            await prisma.otpCode.deleteMany({
              where: { userId: existingUser.id },
            });

            // Delete customer profile if it exists
            await prisma.customer.deleteMany({
              where: { id: existingUser.id },
            });

            // Delete the incomplete user
            await prisma.user.delete({
              where: { id: existingUser.id },
            });
          });

          console.log(
            `Cleaned up incomplete registration for phone: ${phoneNumber.trim()}`
          );
        } catch (cleanupError) {
          console.error(
            "Error cleaning up incomplete registration:",
            cleanupError
          );
          return res.status(500).json({
            message: "Error processing registration. Please try again.",
          });
        }
      } else {
        // Fully registered user exists
        return res.status(400).json({
          message: "Phone number is already registered and verified",
        });
      }
    }

    // Generate and send OTP using VerifyNow
    try {
      const otpResponse = await sendOtpToPhone({
        phoneNumber: phoneNumber.trim(),
        channel: "sms", // or "whatsapp" if preferred
      });

      if (!otpResponse.success) {
        return res.status(500).json({
          message: "Failed to send OTP",
          error: otpResponse.error,
        });
      }

      // Create a temporary user record to store the verificationId
      // We'll use isFullyRegistered: false to mark it as temporary
      const tempUser = await prisma.user.create({
        data: {
          name: name.trim(),
          phoneNumber: phoneNumber.trim(),
          email: null,
          password: null,
          role: "customer",
          isFullyRegistered: false, // Mark as incomplete registration
        },
      });

      // Store OTP record with the temp user ID
      await prisma.otpCode.create({
        data: {
          userId: tempUser.id,
          channel: "phone",
          destination: phoneNumber.trim(),
          codeHash: null, // VerifyNow handles the OTP, we don't store hash
          verificationId: otpResponse.verificationId,
          expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
        },
      });

      res.json({
        message: "OTP sent successfully",
        phoneNumber: phoneNumber.trim(),
      });
    } catch (otpError) {
      console.error("OTP sending error:", otpError);
      return res.status(500).json({
        message: "Failed to send OTP",
        error: otpError.message,
      });
    }
  } catch (error) {
    console.error("Customer registration error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
});

// Customer Registration - Step 2: Verify OTP and Create Account
router.post("/customer/verify-registration", async (req, res) => {
  try {
    const { phoneNumber, otp } = req.body;

    // Validate required fields
    if (!phoneNumber || !otp) {
      return res.status(400).json({
        message: "Phone number and OTP are required",
      });
    }

    // Find the most recent OTP record for this phone number
    // Look for temp users (isFullyRegistered: false) with unused OTP
    const otpRecord = await prisma.otpCode.findFirst({
      where: {
        channel: "phone",
        destination: phoneNumber.trim(),
        expiresAt: { gt: new Date() },
        consumedAt: null,
        user: {
          role: "customer",
          isFullyRegistered: false, // Only temp registration users
          phoneNumber: phoneNumber.trim(),
        },
      },
      orderBy: { createdAt: "desc" },
      include: {
        user: true,
      },
    });

    if (!otpRecord) {
      // Check if there's an expired OTP or no OTP at all
      const expiredOrConsumedOtp = await prisma.otpCode.findFirst({
        where: {
          channel: "phone",
          destination: phoneNumber.trim(),
          user: {
            role: "customer",
            isFullyRegistered: false,
            phoneNumber: phoneNumber.trim(),
          },
        },
        orderBy: { createdAt: "desc" },
        include: { user: true },
      });

      if (expiredOrConsumedOtp) {
        // Clean up expired/consumed incomplete registration
        try {
          await prisma.$transaction(async (prisma) => {
            await prisma.otpCode.deleteMany({
              where: { userId: expiredOrConsumedOtp.userId },
            });
            await prisma.customer.deleteMany({
              where: { id: expiredOrConsumedOtp.userId },
            });
            await prisma.user.delete({
              where: { id: expiredOrConsumedOtp.userId },
            });
          });

          return res.status(400).json({
            message: "OTP has expired. Please register again to get a new OTP.",
          });
        } catch (cleanupError) {
          console.error(
            "Error cleaning up expired registration:",
            cleanupError
          );
        }
      }

      return res.status(400).json({
        message:
          "Invalid or expired OTP request. Please register again to get a new OTP.",
      });
    }

    // Additional validation: Check if OTP is too old (even if not expired)
    const otpAge = Date.now() - new Date(otpRecord.createdAt).getTime();
    const maxOtpAge = 15 * 60 * 1000; // 15 minutes max age

    if (otpAge > maxOtpAge) {
      // Clean up old registration attempt
      try {
        await prisma.$transaction(async (prisma) => {
          await prisma.otpCode.deleteMany({
            where: { userId: otpRecord.userId },
          });
          await prisma.customer.deleteMany({
            where: { id: otpRecord.userId },
          });
          await prisma.user.delete({
            where: { id: otpRecord.userId },
          });
        });

        return res.status(400).json({
          message: "Registration session has expired. Please register again.",
        });
      } catch (cleanupError) {
        console.error("Error cleaning up old registration:", cleanupError);
      }
    }

    // Verify OTP using VerifyNow
    try {
      const isValid = await validateOtpVerifyNow({
        verificationId: otpRecord.verificationId,
        code: otp,
      });

      if (!isValid) {
        // Increment attempt count
        await prisma.otpCode.update({
          where: { id: otpRecord.id },
          data: { attemptCount: { increment: 1 } },
        });
        return res.status(400).json({ message: "Invalid OTP" });
      }

      // Complete the registration in transaction
      const result = await prisma.$transaction(async (prisma) => {
        // Update user to mark as fully registered
        const user = await prisma.user.update({
          where: { id: otpRecord.userId },
          data: {
            isFullyRegistered: true,
          },
        });

        // Create customer profile
        const customer = await prisma.customer.create({
          data: {
            id: user.id,
            whatsappNumber: phoneNumber.trim(), // Default to phone number
          },
        });

        // Mark OTP as consumed
        await prisma.otpCode.update({
          where: { id: otpRecord.id },
          data: { consumedAt: new Date() },
        });

        return { user, customer };
      });

      // Generate JWT token
      const token = jwt.sign(
        { userId: result.user.id, role: result.user.role },
        process.env.JWT_SECRET,
        { expiresIn: "24h" }
      );

      res.status(201).json({
        message: "Customer account created successfully",
        token,
        user: {
          id: result.user.id,
          name: result.user.name,
          phoneNumber: result.user.phoneNumber,
          role: result.user.role,
          isFullyRegistered: result.user.isFullyRegistered,
          profile: result.customer,
        },
      });
    } catch (verifyError) {
      console.error("OTP verification error:", verifyError);
      return res.status(500).json({
        message: "OTP verification failed",
        error: verifyError.message,
      });
    }
  } catch (error) {
    console.error("Customer account creation error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
});

// Register
// router.post("/register", async (req, res) => {
//   try {
//     const { username, email, password, role, accountInfo, addresses } =
//       req.body;

//     const existing = await prisma.user.findFirst({
//       where: { OR: [{ email }, { username }] },
//       select: { id: true },
//     });
//     if (existing)
//       return res.status(400).json({ message: "User already exists" });

//     const hashedPassword = await bcrypt.hash(password, 10);

//     const created = await prisma.user.create({
//       data: {
//         username,
//         email,
//         password: hashedPassword,
//         role,
//         accountInfo: accountInfo || null,
//         addresses: Array.isArray(addresses) ? addresses : null,
//       },
//       select: { id: true, role: true, username: true },
//     });

//     if (role === "customer") {
//       await prisma.customer.create({ data: { userId: created.id } });
//     }

//     res.status(201).json({ message: "User registered successfully" });
//   } catch (err) {
//     res.status(500).json({ message: "Server error", error: err.message });
//   }
// });

// Register With OTP
router.post("/register", async (req, res) => {
  try {
    const { name, email, phoneNumber, type, role, password } = req.body;
    const userRole = role.toLowerCase();

    // At least one of email or phone number is required
    if (
      (!email || email.trim() === "") &&
      (!phoneNumber || phoneNumber.trim() === "")
    ) {
      return res
        .status(400)
        .json({ message: "Either email or phone number is required" });
    }

    if (!name) {
      return res.status(400).json({ message: "Name is required" });
    }

    // Password should only be required if NOT a customer
    if (userRole !== "customer") {
      if (!password || password.trim() === "") {
        return res.status(400).json({ message: "Password is required" });
      }
    }

    // Check for existing user with either email or phone
    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          ...(email && email.trim() !== "" ? [{ email: email.trim() }] : []),
          ...(phoneNumber && phoneNumber.trim() !== ""
            ? [{ phoneNumber: phoneNumber.trim() }]
            : []),
        ],
      },
      select: { id: true },
    });

    if (existing)
      return res.status(400).json({ message: "User already exists" });

    // Hash password only if provided
    let hashedPassword = null;
    if (password && password.trim() !== "") {
      hashedPassword = await bcrypt.hash(password.trim(), 10);
    }

    const created = await prisma.user.create({
      data: {
        name,
        email: email && email.trim() !== "" ? email.trim() : null,
        phoneNumber:
          phoneNumber && phoneNumber.trim() !== "" ? phoneNumber.trim() : null,
        password: hashedPassword,
        role: userRole,
        isFullyRegistered: false,
      },
      select: { id: true, role: true },
    });

    // Create role-specific profile
    if (userRole === "customer") {
      await prisma.customer.create({
        data: {
          id: created.id,
          whatsappNumber:
            phoneNumber && phoneNumber.trim() !== ""
              ? phoneNumber.trim()
              : null, // Default to phone number
        },
      });
    } else if (userRole === "supplier") {
      await prisma.supplier.create({
        data: {
          id: created.id,
          shopName: "", // To be filled later
          shopAddress: "", // To be filled later
          activeYears: 0,
          brandsProvided: [],
          offers: [],
        },
      });
    } else if (userRole === "transporter") {
      await prisma.transporter.create({
        data: {
          id: created.id,
          vehicleName: "", // To be filled later
          vehicleNumber: `TMP-${Date.now()}`, // Temporary unique value, to be updated later
          driverContactNumber:
            phoneNumber && phoneNumber.trim() !== "" ? phoneNumber.trim() : "", // Default to registered phone
          cleanerContactNumber: null,
        },
      });
    }

    res.status(201).json({ message: "User registered successfully" });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Login
router.post("/login", async (req, res) => {
  try {
    const { email, phoneNumber, password } = req.body;

    // At least one of email or phone number is required
    if (!email && !phoneNumber) {
      return res
        .status(400)
        .json({ message: "Either email or phone number is required" });
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          ...(email ? [{ email }] : []),
          ...(phoneNumber ? [{ phoneNumber }] : []),
        ],
      },
      include: {
        customer: true,
        supplier: true,
        transporter: true,
      },
    });

    if (!user)
      return res.status(400).json({ message: "Invalid credentials 1" });
    if (user.isBlacklisted)
      return res.status(403).json({ message: "User is blacklisted" });
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(400).json({ message: "Invalid credentials 2" });
    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    // Get role-specific profile data
    let profileData = null;
    if (user.role === "customer") profileData = user.customer;
    else if (user.role === "supplier") profileData = user.supplier;
    else if (user.role === "transporter") profileData = user.transporter;

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber,
        role: user.role,
        isFullyRegistered: user.isFullyRegistered,
        profile: profileData,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Phone Login - Step 1: Send OTP
router.post("/login/phone", async (req, res) => {
  try {
    const { phoneNumber } = req.body;

    // Validate required field
    if (!phoneNumber) {
      return res.status(400).json({
        message: "Phone number is required",
      });
    }

    // Validate phone number format (basic validation)
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    if (!phoneRegex.test(phoneNumber.replace(/\s/g, ""))) {
      return res.status(400).json({
        message: "Invalid phone number format",
      });
    }

    // Check if user exists with this phone number
    const user = await prisma.user.findFirst({
      where: {
        phoneNumber: phoneNumber.trim(),
        isFullyRegistered: true, // Only allow login for fully registered users
      },
    });

    if (!user) {
      // Check if there's an incomplete registration for this phone number
      const incompleteUser = await prisma.user.findFirst({
        where: {
          phoneNumber: phoneNumber.trim(),
          isFullyRegistered: false,
        },
      });

      if (incompleteUser) {
        return res.status(400).json({
          message:
            "Account registration is incomplete. Please complete your registration first.",
          suggestion:
            "Use the registration endpoint to complete your account setup.",
        });
      }

      return res.status(404).json({
        message: "No account found with this phone number",
      });
    }

    // Check if user is blacklisted
    if (user.isBlacklisted) {
      return res.status(403).json({
        message: "Account is blacklisted",
      });
    }

    // Generate and send OTP using VerifyNow
    try {
      const otpResponse = await sendOtpToPhone({
        phoneNumber: phoneNumber.trim(),
        channel: "sms", // or "whatsapp" if preferred
      });

      if (!otpResponse.success) {
        return res.status(500).json({
          message: "Failed to send OTP",
          error: otpResponse.error,
        });
      }

      // Store OTP record for verification
      await prisma.otpCode.create({
        data: {
          userId: user.id,
          channel: "phone",
          destination: phoneNumber.trim(),
          codeHash: null, // VerifyNow handles the OTP, we don't store hash
          verificationId: otpResponse.verificationId,
          expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
        },
      });

      res.json({
        message: "OTP sent successfully",
        phoneNumber: phoneNumber.trim(),
        // Note: Don't return verificationId for security - it will be looked up during verification
      });
    } catch (otpError) {
      console.error("Login OTP sending error:", otpError);
      return res.status(500).json({
        message: "Failed to send OTP",
        error: otpError.message,
      });
    }
  } catch (error) {
    console.error("Phone login error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
});

// Verify OTP and login
router.post("/verify-otp", async (req, res) => {
  try {
    const { type, destination, otp } = req.body; // Removed verificationId from required params
    if (!type || !destination || !otp) {
      return res
        .status(400)
        .json({ message: "Type, destination and OTP are required" });
    }
    // Find user
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: type === "email" ? destination : undefined },
          { phoneNumber: type === "phone" ? destination : undefined },
        ],
      },
      include: {
        customer: true,
        supplier: true,
        transporter: true,
      },
    });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    if (type === "phone") {
      // Use VerifyNow for phone OTP validation

      // Find the latest unexpired and unconsumed phone OTP record
      const otpRecord = await prisma.otpCode.findFirst({
        where: {
          userId: user.id,
          channel: type,
          destination,
          expiresAt: { gt: new Date() },
          consumedAt: null,
          verificationId: { not: null },
        },
        orderBy: { createdAt: "desc" },
      });

      if (!otpRecord || !otpRecord.verificationId) {
        return res.status(400).json({ message: "No valid OTP request found" });
      }

      try {
        const isValid = await validateOtpVerifyNow({
          verificationId: otpRecord.verificationId,
          code: otp,
        });
        if (!isValid) {
          // Increment attempt count
          await prisma.otpCode.update({
            where: { id: otpRecord.id },
            data: { attemptCount: { increment: 1 } },
          });
          return res.status(400).json({ message: "Invalid OTP" });
        }

        // Mark OTP as consumed
        await prisma.otpCode.update({
          where: { id: otpRecord.id },
          data: { consumedAt: new Date() },
        });

        // Generate JWT token
        const token = jwt.sign(
          { userId: user.id, role: user.role },
          process.env.JWT_SECRET,
          { expiresIn: "24h" }
        );
        let profileData = null;
        if (user.role === "customer") profileData = user.customer;
        else if (user.role === "supplier") profileData = user.supplier;
        else if (user.role === "transporter") profileData = user.transporter;
        res.json({
          token,
          user: {
            name: user.name,
            id: user.id,
            email: user.email,
            phoneNumber: user.phoneNumber,
            role: user.role,
            isFullyRegistered: user.isFullyRegistered,
            profile: profileData,
          },
        });
      } catch (err) {
        res
          .status(500)
          .json({ message: "OTP verification failed", error: err.message });
      }
    } else {
      // Email OTP (existing logic)
      // Find latest unexpired and unconsumed OTP
      const otpRecord = await prisma.otpCode.findFirst({
        where: {
          userId: user.id,
          channel: type,
          destination,
          expiresAt: { gt: new Date() },
          consumedAt: null,
        },
        orderBy: { createdAt: "desc" },
      });
      if (!otpRecord) {
        return res.status(400).json({ message: "Invalid or expired OTP" });
      }
      // Verify OTP
      const isValid = await verifyOTP(otp, otpRecord.codeHash);
      if (!isValid) {
        // Increment attempt count
        await prisma.otpCode.update({
          where: { id: otpRecord.id },
          data: { attemptCount: { increment: 1 } },
        });
        return res.status(400).json({ message: "Invalid OTP" });
      }
      // Mark OTP as consumed
      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { consumedAt: new Date() },
      });
      // Generate JWT token
      const token = jwt.sign(
        { userId: user.id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: "24h" }
      );
      let profileData = null;
      if (user.role === "customer") profileData = user.customer;
      else if (user.role === "supplier") profileData = user.supplier;
      else if (user.role === "transporter") profileData = user.transporter;
      res.json({
        token,
        user: {
          name: user.name,
          id: user.id,
          email: user.email,
          phoneNumber: user.phoneNumber,
          role: user.role,
          isFullyRegistered: user.isFullyRegistered,
          profile: profileData,
        },
      });
    }
  } catch (err) {
    console.error("OTP Verification Error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Logout (client should just delete token)
router.post("/logout", (req, res) => {
  // For JWT, logout is handled client-side by deleting the token
  res.json({ message: "Logged out" });
});

// Cleanup incomplete registrations (utility endpoint)
router.post("/cleanup-incomplete-registration", async (req, res) => {
  try {
    const { phoneNumber } = req.body;

    if (!phoneNumber) {
      return res.status(400).json({
        message: "Phone number is required",
      });
    }

    // Find incomplete registration
    const incompleteUser = await prisma.user.findFirst({
      where: {
        phoneNumber: phoneNumber.trim(),
        isFullyRegistered: false,
        role: "customer",
      },
    });

    if (!incompleteUser) {
      return res.status(404).json({
        message: "No incomplete registration found for this phone number",
      });
    }

    // Clean up incomplete registration
    try {
      await prisma.$transaction(async (prisma) => {
        // Delete associated OTP codes
        await prisma.otpCode.deleteMany({
          where: { userId: incompleteUser.id },
        });

        // Delete customer profile if it exists
        await prisma.customer.deleteMany({
          where: { id: incompleteUser.id },
        });

        // Delete the incomplete user
        await prisma.user.delete({
          where: { id: incompleteUser.id },
        });
      });

      res.json({
        message:
          "Incomplete registration cleaned up successfully. You can now register again.",
        phoneNumber: phoneNumber.trim(),
      });
    } catch (cleanupError) {
      console.error("Error during cleanup:", cleanupError);
      res.status(500).json({
        message: "Error cleaning up incomplete registration",
        error: cleanupError.message,
      });
    }
  } catch (error) {
    console.error("Cleanup endpoint error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
});

module.exports = router;
