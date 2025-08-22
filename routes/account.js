const express = require("express");
const { prisma } = require("../lib/prisma");
const {
  auth,
  requireCustomer,
  requireSupplier,
  requireAdmin,
  requireTransporter,
} = require("../middleware/auth");

const router = express.Router();

// Get own account info
router.get("/me", auth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        id: true,
        email: true,
        role: true,
        accountInfo: true,
        supplierInfo: true,
        transporterInfo: true,
        addresses: true,
        isActive: true,
        isBlacklisted: true,
        createdAt: true,
      },
    });
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Update own account info
router.put("/me", auth, async (req, res) => {
  try {
    const updates = req.body;
    const id = updates.id;
    updates["addresses"] = updates["address"];
    // delete updates.password;
    // delete updates.role;
    delete updates.address;
    delete updates.id;
    delete updates.name;
    delete updates.phone;
    console.log(updates);
    const user = await prisma.user.update({
      where: { id: id },
      data: updates,
      select: {
        id: true,
        email: true,
        role: true,
        accountInfo: true,
        supplierInfo: true,
        transporterInfo: true,
        addresses: true,
        isActive: true,
        isBlacklisted: true,
        createdAt: true,
      },
    });
    res.json({ message: "Profile updated successfully", user });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Customer: Add address
router.post("/me/addresses", auth, requireCustomer, async (req, res) => {
  try {
    const { address } = req.body;
    const current = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { addresses: true },
    });
    const nextAddresses = Array.isArray(current?.addresses)
      ? [...current.addresses, address]
      : [address];
    const user = await prisma.user.update({
      where: { id: req.user.userId },
      data: { addresses: nextAddresses },
      select: {
        id: true,
        email: true,
        role: true,
        accountInfo: true,
        supplierInfo: true,
        transporterInfo: true,
        addresses: true,
      },
    });
    res.json({ message: "Address added successfully", user });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Customer: Remove address
router.delete("/me/addresses/:idx", auth, requireCustomer, async (req, res) => {
  try {
    const idx = parseInt(req.params.idx);
    const current = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { addresses: true },
    });
    if (!current) return res.status(404).json({ message: "User not found" });
    const addresses = Array.isArray(current.addresses) ? current.addresses : [];
    if (!addresses[idx])
      return res.status(404).json({ message: "Address not found" });
    addresses.splice(idx, 1);
    const user = await prisma.user.update({
      where: { id: req.user.userId },
      data: { addresses },
      select: { id: true, addresses: true },
    });
    res.json({ message: "Address removed successfully", user });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Supplier: Update supplier info
router.put("/me/supplier-info", auth, requireSupplier, async (req, res) => {
  try {
    const { supplierInfo } = req.body;
    const user = await prisma.user.update({
      where: { id: req.user.userId },
      data: { supplierInfo },
      select: { id: true, supplierInfo: true },
    });
    res.json({ message: "Supplier info updated successfully", user });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Transporter: Update transporter info
router.put(
  "/me/transporter-info",
  auth,
  requireTransporter,
  async (req, res) => {
    try {
      const { transporterInfo } = req.body;
      const user = await prisma.user.update({
        where: { id: req.user.userId },
        data: { transporterInfo },
        select: { id: true, transporterInfo: true },
      });
      res.json({ message: "Transporter info updated successfully", user });
    } catch (err) {
      res.status(500).json({ message: "Server error", error: err.message });
    }
  }
);

// Admin: Blacklist user
router.put("/blacklist/:id", auth, requireAdmin, async (req, res) => {
  try {
    const { isBlacklisted } = req.body;
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isBlacklisted: Boolean(isBlacklisted) },
      select: { id: true, email: true, isBlacklisted: true },
    });
    res.json({
      message: `User ${
        isBlacklisted ? "blacklisted" : "unblacklisted"
      } successfully`,
      user,
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Admin: Get all users
router.get("/users", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, role, search } = req.query;
    const where = {
      ...(role ? { role } : {}),
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: "insensitive" } },
              {
                accountInfo: {
                  path: ["phone"],
                  contains: search,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {}),
    };
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          role: true,
          accountInfo: true,
          isActive: true,
          isBlacklisted: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.user.count({ where }),
    ]);
    res.json({
      users,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

module.exports = router;
