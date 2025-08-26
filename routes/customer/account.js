const express = require("express");
const { auth, requireCustomer } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get customer profile
router.get("/profile", auth, requireCustomer, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      include: {
        customer: true,
      },
    });
    if (!user || !user.customer)
      return res.status(404).json({ message: "Customer profile not found" });

    const profile = {
      id: user.id,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      isFullyRegistered: user.isFullyRegistered,
      whatsappNumber: user.customer.whatsappNumber,
    };

    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update customer profile
router.put("/profile", auth, requireCustomer, async (req, res) => {
  try {
    const { name, whatsappNumber } = req.body;

    // Update user basic info
    const user = await prisma.user.update({
      where: { id: req.user.userId },
      data: {
        name,
        isFullyRegistered: true,
      },
    });

    // Update customer specific info
    const customer = await prisma.customer.update({
      where: { id: req.user.userId },
      data: {
        whatsappNumber,
      },
    });

    res.json({
      message: "Profile updated successfully",
      profile: {
        ...user,
        ...customer,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
