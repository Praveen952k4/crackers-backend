const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");
const bcrypt = require("bcryptjs");

const router = express.Router();

// Get all suppliers
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;
    const where = {
      user: {
        role: "supplier",
      },
      ...(search
        ? {
            OR: [
              { user: { name: { contains: search } } },
              { user: { email: { contains: search } } },
              {
                user: {
                  phoneNumber: { contains: search },
                },
              },
              { shopName: { contains: search } },
            ],
          }
        : {}),
    };

    const [suppliers, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        select: {
          id: true,
          offers: true,
          shopAddress: true,
          shopName: true,
          activeYears: true,
          brandsProvided: true,
          shopQuality: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phoneNumber: true,
              // isActive: true,
              isBlacklisted: true,
              createdAt: true,
            },
          },
          productPrices: {
            select: {
              price: true,
              isAvailable: true,
              product: {
                select: {
                  name: true,
                  productCategory: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { user: { createdAt: "desc" } },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.supplier.count({ where }),
    ]);
    res.json({
      suppliers,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Register new supplier
router.post("/", auth, requireAdmin, async (req, res) => {
  try {
    const {
      name,
      email,
      phoneNumber,
      password,
      shopName,
      shopAddress,
      activeYears,
      brandsProvided,
      shopQuality,
      rating,
      offers,
    } = req.body;

    // Check for existing user
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: email || null }, { phoneNumber: phoneNumber || null }],
      },
    });

    if (existing) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user and supplier profile in a transaction
    const result = await prisma.$transaction(async (prisma) => {
      const user = await prisma.user.create({
        data: {
          name,
          email,
          phoneNumber,
          password: hashedPassword,
          role: "supplier",
          isFullyRegistered: true,
        },
      });

      const supplier = await prisma.supplier.create({
        data: {
          id: user.id,
          shopName,
          shopAddress,
          activeYears: parseInt(activeYears) || 0,
          brandsProvided: brandsProvided || [],
          shopQuality: shopQuality,
          rating: Number(rating),
          offers: offers || [],
        },
      });

      return { user, supplier };
    });

    res.status(201).json({
      message: "Supplier registered successfully",
      supplier: {
        ...result.user,
        supplier: result.supplier,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update supplier
router.put("/:supplierId", auth, requireAdmin, async (req, res) => {
  try {
    const {
      name,
      email,
      phoneNumber,
      password,
      shopName,
      shopAddress,
      activeYears,
      brandsProvided,
      isBlacklisted,
      offers,
      shopQuality,
    } = req.body;

    const result = await prisma.$transaction(async (prismaTx) => {
      // Prepare user data update
      const userData = {
        name,
        email,
        phoneNumber,
        isBlacklisted: isBlacklisted !== undefined ? isBlacklisted : undefined,
      };

      // Hash password if provided
      if (password) {
        userData.password = await bcrypt.hash(password, 10);
      }

      const user = await prismaTx.user.update({
        where: { id: req.params.supplierId },
        data: userData,
      });

      const supplier = await prismaTx.supplier.update({
        where: { id: req.params.supplierId },
        data: {
          shopName,
          shopAddress,
          activeYears:
            activeYears !== undefined ? parseInt(activeYears) : undefined,
          brandsProvided: Array.isArray(brandsProvided)
            ? brandsProvided
            : undefined,
          offers: Array.isArray(offers) ? offers : undefined,
        },
      });

      return { user, supplier };
    });

    res.json({
      message: "Supplier updated successfully",
      user: result.user,
      supplier: result.supplier,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Delete supplier
router.delete("/:supplierId", auth, requireAdmin, async (req, res) => {
  try {
    const supplierId = req.params.supplierId;

    const result = await prisma.$transaction(async (prismaTx) => {
      // First, delete the Supplier record
      const supplier = await prismaTx.supplier.delete({
        where: { id: supplierId },
      });

      // Then, delete the User record
      const user = await prismaTx.user.delete({
        where: { id: supplierId },
      });

      return { user, supplier };
    });

    res.json({
      message: "Supplier deleted successfully",
      user: result.user,
      supplier: result.supplier,
    });
  } catch (error) {
    // Handle foreign key errors
    if (error.code === "P2003") {
      return res.status(400).json({
        message: "Cannot delete supplier: related records exist.",
        error: error.message,
      });
    }

    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
