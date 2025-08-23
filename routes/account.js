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
      include: {
        customer: true,
        supplier: true,
        transporter: true,
      },
    });

    if (!user) return res.status(404).json({ message: "User not found" });

    // Get role-specific profile
    const roleProfile = user[user.role.toLowerCase()];

    const response = {
      id: user.id,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      role: user.role,
      isBlacklisted: user.isBlacklisted,
      isFullyRegistered: user.isFullyRegistered,
      createdAt: user.createdAt,
      profile: roleProfile,
    };

    res.json(response);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Update own account info
router.put("/me", auth, async (req, res) => {
  try {
    const { name, email, phoneNumber, ...profileUpdates } = req.body;

    // Update base user info and role-specific profile
    const [updatedUser, profileData] = await prisma.$transaction(
      async (prisma) => {
        const updatedUser = await prisma.user.update({
          where: { id: req.user.userId },
          data: {
            name,
            email,
            phoneNumber,
            isFullyRegistered: true,
          },
        });

        let profileData = null;
        if (updatedUser.role === "customer" && profileUpdates.customer) {
          profileData = await prisma.customer.update({
            where: { userId: updatedUser.id },
            data: {
              dateOfBirth: profileUpdates.customer.dateOfBirth,
              whatsappNumber: profileUpdates.customer.whatsappNumber,
              addresses: profileUpdates.customer.addresses,
              aadhaarNumber: profileUpdates.customer.aadhaarNumber,
              aadhaarLast4: profileUpdates.customer.aadhaarLast4,
            },
          });
        } else if (updatedUser.role === "supplier" && profileUpdates.supplier) {
          profileData = await prisma.supplier.update({
            where: { userId: updatedUser.id },
            data: {
              shopName: profileUpdates.supplier.shopName,
              shopAddress: profileUpdates.supplier.shopAddress,
              activeYears: profileUpdates.supplier.activeYears,
              brandsProvided: profileUpdates.supplier.brandsProvided,
            },
          });
        } else if (
          updatedUser.role === "transporter" &&
          profileUpdates.transporter
        ) {
          profileData = await prisma.transporter.update({
            where: { userId: updatedUser.id },
            data: {
              vehicleName: profileUpdates.transporter.vehicleName,
              vehicleNumber: profileUpdates.transporter.vehicleNumber,
              driverContactNumber:
                profileUpdates.transporter.driverContactNumber,
              cleanerContactNumber:
                profileUpdates.transporter.cleanerContactNumber,
            },
          });
        }

        return [updatedUser, profileData];
      }
    );

    res.json({
      message: "Profile updated successfully",
      user: {
        ...updatedUser,
        profile: profileData,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Customer: Add address
router.post("/me/addresses", auth, requireCustomer, async (req, res) => {
  try {
    const { address } = req.body;

    const customer = await prisma.customer.findUnique({
      where: { userId: req.user.userId },
      select: { id: true, addresses: true },
    });
    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    const nextAddresses = Array.isArray(customer.addresses)
      ? [...customer.addresses, address]
      : [address];

    const updatedCustomer = await prisma.customer.update({
      where: { userId: req.user.userId },
      data: { addresses: nextAddresses },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            role: true,
          },
        },
      },
    });

    res.json({
      message: "Address added successfully",
      customer: {
        ...updatedCustomer,
        user: updatedCustomer.user,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Customer: Remove address
router.delete("/me/addresses/:idx", auth, requireCustomer, async (req, res) => {
  try {
    const idx = parseInt(req.params.idx);
    const customer = await prisma.customer.findUnique({
      where: { userId: req.user.userId },
      select: { id: true, addresses: true },
    });
    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    const addresses = Array.isArray(customer.addresses)
      ? customer.addresses
      : [];
    if (!addresses[idx])
      return res.status(404).json({ message: "Address not found" });

    addresses.splice(idx, 1);
    const updatedCustomer = await prisma.customer.update({
      where: { userId: req.user.userId },
      data: { addresses },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            role: true,
          },
        },
      },
    });

    res.json({
      message: "Address removed successfully",
      customer: {
        ...updatedCustomer,
        user: updatedCustomer.user,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Supplier: Update supplier info
router.put("/me/supplier-info", auth, requireSupplier, async (req, res) => {
  try {
    const { shopName, shopAddress, activeYears, brandsProvided } = req.body;

    const supplier = await prisma.supplier.findUnique({
      where: { userId: req.user.userId },
    });
    if (!supplier)
      return res.status(404).json({ message: "Supplier profile not found" });

    const updatedSupplier = await prisma.supplier.update({
      where: { userId: req.user.userId },
      data: {
        shopName: shopName || supplier.shopName,
        shopAddress: shopAddress || supplier.shopAddress,
        activeYears: activeYears || supplier.activeYears,
        brandsProvided: brandsProvided || supplier.brandsProvided,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            role: true,
          },
        },
      },
    });

    res.json({
      message: "Supplier info updated successfully",
      supplier: {
        ...updatedSupplier,
        user: updatedSupplier.user,
      },
    });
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
