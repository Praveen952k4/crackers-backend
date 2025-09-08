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
} = require("../utils/verifynow");

const router = express.Router();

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
            ? [{ phoneNumber: phoneNumber.trim() }]: []),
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

// Logout (client should just delete token)
router.post("/logout", (req, res) => {
  // For JWT, logout is handled client-side by deleting the token
  res.json({ message: "Logged out" });
});

// Request OTP for login
// OTP for Registration (new user)
router.post("/register-request-otp", async (req, res) => {
  try {
    const { type, destination, countryCode = "91", name } = req.body;

    if (!type || !destination) {
      return res.status(400).json({ message: "Type and destination are required" });
    }
    if (type !== "email" && type !== "phone") {
      return res.status(400).json({ message: "Invalid type. Must be email or phone" });
    }

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: type === "email" ? destination : undefined },
          { phoneNumber: type === "phone" ? destination : undefined },
        ],
      },
    });

    if (existingUser) {
      return res.status(400).json({ message: "User already exists, please login" });
    }

    // Create user
    const user = await prisma.user.create({
      data: {
        name,
        email: type === "email" ? destination : null,
        phoneNumber: type === "phone" ? destination : null,
        isBlacklisted: false,
        role: "customer",
      },
    });

    // OTP Logic
    if (type === "phone") {
      const result = await sendOtpVerifyNow({
        countryCode,
        mobileNumber: destination,
        flowType: "SMS",
      });

      await prisma.otpCode.create({
        data: {
          userId: user.id,
          channel: type,
          destination,
          verificationId: result.verificationId,
          expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        },
      });

      return res.json({ message: "OTP sent for registration" });
    } else {
      const otp = generateOTP();
      await createOTPRecord(user.id, type, destination, otp, "registration");
      const sendResult = sendOTP(type, destination, otp);

      return res.json({
        message: "OTP sent for registration",
        ...(sendResult.devMode && { dev: sendResult.devMode }),
      });
    }
  } catch (err) {
    console.error("Registration OTP Error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});
// OTP for Login (existing user)
router.post("/verify-request-otp", async (req, res) => {
  try {
    const { type, destination, countryCode = "91" } = req.body;

    if (!type || !destination) {
      return res.status(400).json({ message: "Type and destination are required" });
    }
    if (type !== "email" && type !== "phone") {
      return res.status(400).json({ message: "Invalid type. Must be email or phone" });
    }

    // Must be existing user
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: type === "email" ? destination : undefined },
          { phoneNumber: type === "phone" ? destination : undefined },
        ],
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found, please register" });
    }

    if (user.isBlacklisted) {
      return res.status(403).json({ message: "User is blacklisted" });
    }

    // OTP Logic
    if (type === "phone") {
      const result = await sendOtpVerifyNow({
        countryCode,
        mobileNumber: destination,
        flowType: "SMS",
      });

      await prisma.otpCode.create({
        data: {
          userId: user.id,
          channel: type,
          destination,
          verificationId: result.verificationId,
          expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        },
      });

      return res.json({ message: "OTP sent for login" });
    } else {
      const otp = generateOTP();
      await createOTPRecord(user.id, type, destination, otp, "login");
      const sendResult = sendOTP(type, destination, otp);

      return res.json({
        message: "OTP sent for login",
        ...(sendResult.devMode && { dev: sendResult.devMode }),
      });
    }
  } catch (err) {
    console.error("Login OTP Error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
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

module.exports = router;
