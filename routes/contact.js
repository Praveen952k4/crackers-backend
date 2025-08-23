const express = require("express");
const { prisma } = require("../lib/prisma");

const router = express.Router();

// Submit contact form (Public)
router.post("/", async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;

    // Validate required fields
    if (!name || !email || !subject || !message) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    const contact = await prisma.contact.create({
      data: {
        name,
        email,
        subject,
        message,
        status: "new",
        isResolved: false,
      },
    });

    res.status(201).json({
      message:
        "Contact form submitted successfully. We will get back to you soon!",
      contactId: contact.id,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
