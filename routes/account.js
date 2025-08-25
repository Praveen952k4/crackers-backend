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
        // Check if all required fields are present to mark as fully registered
        let isFullyRegistered = false;

        if (req.user.role === "customer" && profileUpdates.customer) {
          // Check if customer has all required fields
          isFullyRegistered = !!(name && email && phoneNumber);
        } else if (req.user.role === "supplier" && profileUpdates.supplier) {
          // Check if supplier has all required fields
          isFullyRegistered = !!(
            name &&
            email &&
            phoneNumber &&
            profileUpdates.supplier.shopName &&
            profileUpdates.supplier.shopAddress &&
            profileUpdates.supplier.activeYears &&
            profileUpdates.supplier.brandsProvided &&
            profileUpdates.supplier.brandsProvided.length > 0
          );
        } else if (
          req.user.role === "transporter" &&
          profileUpdates.transporter
        ) {
          // Check if transporter has all required fields
          isFullyRegistered = !!(
            name &&
            email &&
            phoneNumber &&
            profileUpdates.transporter.vehicleName &&
            profileUpdates.transporter.vehicleNumber &&
            profileUpdates.transporter.driverContactNumber
          );
        }

        const updatedUser = await prisma.user.update({
          where: { id: req.user.userId },
          data: {
            name,
            email,
            phoneNumber,
            isFullyRegistered,
          },
        });

        let profileData = null;
        if (updatedUser.role === "customer" && profileUpdates.customer) {
          profileData = await prisma.customer.update({
            where: { id: updatedUser.id },
            data: {
              whatsappNumber: profileUpdates.customer.whatsappNumber,
            },
          });
        } else if (updatedUser.role === "supplier" && profileUpdates.supplier) {
          profileData = await prisma.supplier.update({
            where: { id: updatedUser.id },
            data: {
              shopName: profileUpdates.supplier.shopName,
              shopAddress: profileUpdates.supplier.shopAddress,
              activeYears: parseInt(profileUpdates.supplier.activeYears) || 0,
              brandsProvided: profileUpdates.supplier.brandsProvided || [],
            },
          });
        } else if (
          updatedUser.role === "transporter" &&
          profileUpdates.transporter
        ) {
          profileData = await prisma.transporter.update({
            where: { id: updatedUser.id },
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

// Supplier: Update supplier info
router.put("/me/supplier-info", auth, requireSupplier, async (req, res) => {
  try {
    const { shopName, shopAddress, activeYears, brandsProvided } = req.body;

    const supplier = await prisma.supplier.findUnique({
      where: { id: req.user.userId },
    });
    if (!supplier)
      return res.status(404).json({ message: "Supplier profile not found" });

    const updatedSupplier = await prisma.supplier.update({
      where: { id: req.user.userId },
      data: {
        shopName: shopName || supplier.shopName,
        shopAddress: shopAddress || supplier.shopAddress,
        activeYears: activeYears ? parseInt(activeYears) : supplier.activeYears,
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

    // Check if all required fields are filled and update isFullyRegistered if needed
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        name: true,
        email: true,
        phoneNumber: true,
        isFullyRegistered: true,
      },
    });

    const isComplete = !!(
      user.name &&
      user.email &&
      user.phoneNumber &&
      updatedSupplier.shopName &&
      updatedSupplier.shopAddress &&
      updatedSupplier.activeYears &&
      updatedSupplier.brandsProvided?.length > 0
    );

    if (isComplete && !user.isFullyRegistered) {
      await prisma.user.update({
        where: { id: req.user.userId },
        data: { isFullyRegistered: true },
      });
    } else if (!isComplete && user.isFullyRegistered) {
      await prisma.user.update({
        where: { id: req.user.userId },
        data: { isFullyRegistered: false },
      });
    }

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
      const {
        vehicleName,
        vehicleNumber,
        driverContactNumber,
        cleanerContactNumber,
      } = req.body;

      const transporter = await prisma.transporter.findUnique({
        where: { id: req.user.userId },
      });

      if (!transporter) {
        return res
          .status(404)
          .json({ message: "Transporter profile not found" });
      }

      const updatedTransporter = await prisma.transporter.update({
        where: { id: req.user.userId },
        data: {
          vehicleName: vehicleName || transporter.vehicleName,
          vehicleNumber: vehicleNumber || transporter.vehicleNumber,
          driverContactNumber:
            driverContactNumber || transporter.driverContactNumber,
          cleanerContactNumber: cleanerContactNumber,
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

      // Check if all required fields are filled and update isFullyRegistered if needed
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: {
          name: true,
          email: true,
          phoneNumber: true,
          isFullyRegistered: true,
        },
      });

      const isComplete = !!(
        user.name &&
        user.email &&
        user.phoneNumber &&
        updatedTransporter.vehicleName &&
        updatedTransporter.vehicleNumber &&
        updatedTransporter.driverContactNumber
      );

      if (isComplete && !user.isFullyRegistered) {
        await prisma.user.update({
          where: { id: req.user.userId },
          data: { isFullyRegistered: true },
        });
      } else if (!isComplete && user.isFullyRegistered) {
        await prisma.user.update({
          where: { id: req.user.userId },
          data: { isFullyRegistered: false },
        });
      }

      res.json({
        message: "Transporter info updated successfully",
        transporter: {
          ...updatedTransporter,
          user: updatedTransporter.user,
        },
      });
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
    const { page = 1, limit = 10, role, search, isBlacklisted } = req.query;
    const where = {
      ...(role ? { role } : {}),
      ...(isBlacklisted !== undefined
        ? { isBlacklisted: isBlacklisted === "true" }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
              { phoneNumber: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: {
          customer: {
            select: {
              whatsappNumber: true,
            },
          },
          supplier: {
            select: {
              shopName: true,
              shopAddress: true,
              activeYears: true,
              brandsProvided: true,
              rating: true,
            },
          },
          transporter: {
            select: {
              vehicleName: true,
              vehicleNumber: true,
              driverContactNumber: true,
              cleanerContactNumber: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.user.count({ where }),
    ]);

    // Format the response to include role-specific profile data
    const formattedUsers = users.map((user) => {
      const { customer, supplier, transporter, ...userData } = user;
      const roleData = user[user.role.toLowerCase()];

      return {
        ...userData,
        profileData: roleData || null,
      };
    });

    res.json({
      users: formattedUsers,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

module.exports = router;
