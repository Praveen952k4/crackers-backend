const express = require("express");
const { auth, requireSupplier } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get supplier profile
router.get("/", auth, requireSupplier, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      include: {
        supplier: true,
      },
    });
    if (!user || !user.supplier)
      return res.status(404).json({ message: "Supplier profile not found" });

    const profile = {
      id: user.id,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      isFullyRegistered: user.isFullyRegistered,
      shopName: user.supplier.shopName,
      shopAddress: user.supplier.shopAddress,
      activeYears: user.supplier.activeYears,
      brandsProvided: user.supplier.brandsProvided,
      offers: user.supplier.offers,
    };

    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update supplier profile
router.put("/", auth, requireSupplier, async (req, res) => {
  try {
    const { name, shopName, shopAddress, activeYears, brandsProvided, offers } =
      req.body;

    // Update user basic info
    const user = await prisma.user.update({
      where: { id: req.user.userId },
      data: {
        name,
        isFullyRegistered: true,
      },
    });

    // Update supplier specific info
    const supplier = await prisma.supplier.update({
      where: { id: req.user.userId },
      data: {
        shopName,
        shopAddress,
        activeYears,
        brandsProvided,
        offers,
      },
    });

    res.json({
      message: "Profile updated successfully",
      profile: {
        ...user,
        ...supplier,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
