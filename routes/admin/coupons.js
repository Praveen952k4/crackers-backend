const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get all coupons
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, isActive } = req.query;
    const where =
      isActive !== undefined ? { isActive: isActive === "true" } : {};
    const [coupons, total] = await Promise.all([
      prisma.coupon.findMany({
        where,
        include: {
          createdBy: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.coupon.count({ where }),
    ]);
    res.json({
      coupons,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Add new coupon
router.post("/", auth, requireAdmin, async (req, res) => {
  try {
    const {
      code,
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscount,
      startDate,
      endDate,
      usageLimit,
      description,
    } = req.body;

    // Validation
    if (!code || !discountType || !discountValue || !startDate || !endDate) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    if (!["fixed", "percentage"].includes(discountType)) {
      return res
        .status(400)
        .json({
          message: "Invalid discount type. Must be 'fixed' or 'percentage'",
        });
    }

    if (Number(discountValue) <= 0) {
      return res
        .status(400)
        .json({ message: "Discount value must be greater than 0" });
    }

    if (discountType === "percentage" && Number(discountValue) > 100) {
      return res
        .status(400)
        .json({ message: "Percentage discount cannot exceed 100%" });
    }

    if (new Date(startDate) >= new Date(endDate)) {
      return res
        .status(400)
        .json({ message: "End date must be after start date" });
    }

    if (Number(minOrderAmount || 0) < 0) {
      return res
        .status(400)
        .json({ message: "Minimum order amount cannot be negative" });
    }

    if (maxDiscount && Number(maxDiscount) <= 0) {
      return res
        .status(400)
        .json({ message: "Maximum discount must be greater than 0" });
    }

    if (usageLimit && Number(usageLimit) <= 0) {
      return res
        .status(400)
        .json({ message: "Usage limit must be greater than 0" });
    }

    const coupon = await prisma.coupon.create({
      data: {
        code: code.toUpperCase(),
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount || 0),
        maxDiscount: maxDiscount ? Number(maxDiscount) : null,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        usageLimit: usageLimit ? Number(usageLimit) : -1,
        description,
        createdBy: { connect: { id: req.user.userId } },
      },
    });
    res.status(201).json({ message: "Coupon created successfully", coupon });
  } catch (error) {
    if (error.code === "P2002" && error.meta?.target?.includes("code")) {
      return res.status(400).json({ message: "Coupon code already exists" });
    }
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update coupon
router.put("/:couponId", auth, requireAdmin, async (req, res) => {
  try {
    const {
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscount,
      startDate,
      endDate,
      usageLimit,
      description,
      isActive,
    } = req.body;

    // Validation
    if (discountType && !["fixed", "percentage"].includes(discountType)) {
      return res
        .status(400)
        .json({
          message: "Invalid discount type. Must be 'fixed' or 'percentage'",
        });
    }

    if (discountValue && Number(discountValue) <= 0) {
      return res
        .status(400)
        .json({ message: "Discount value must be greater than 0" });
    }

    if (
      discountType === "percentage" &&
      discountValue &&
      Number(discountValue) > 100
    ) {
      return res
        .status(400)
        .json({ message: "Percentage discount cannot exceed 100%" });
    }

    if (startDate && endDate && new Date(startDate) >= new Date(endDate)) {
      return res
        .status(400)
        .json({ message: "End date must be after start date" });
    }

    if (minOrderAmount && Number(minOrderAmount) < 0) {
      return res
        .status(400)
        .json({ message: "Minimum order amount cannot be negative" });
    }

    if (maxDiscount && Number(maxDiscount) <= 0) {
      return res
        .status(400)
        .json({ message: "Maximum discount must be greater than 0" });
    }

    if (usageLimit && Number(usageLimit) <= 0) {
      return res
        .status(400)
        .json({ message: "Usage limit must be greater than 0" });
    }

    const coupon = await prisma.coupon.update({
      where: { id: req.params.couponId },
      data: {
        discountType,
        discountValue: discountValue ? Number(discountValue) : undefined,
        minOrderAmount:
          minOrderAmount !== undefined ? Number(minOrderAmount) : undefined,
        maxDiscount: maxDiscount ? Number(maxDiscount) : undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        usageLimit: usageLimit !== undefined ? Number(usageLimit) : undefined,
        description,
        isActive,
      },
    });
    res.json({ message: "Coupon updated successfully", coupon });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Toggle coupon status
router.patch("/:couponId/toggle", auth, requireAdmin, async (req, res) => {
  try {
    const existing = await prisma.coupon.findUnique({
      where: { id: req.params.couponId },
    });
    if (!existing) return res.status(404).json({ message: "Coupon not found" });

    const coupon = await prisma.coupon.update({
      where: { id: req.params.couponId },
      data: { isActive: !existing.isActive },
    });
    res.json({ message: "Coupon status updated", coupon });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// delete Coupon
router.delete("/:couponId", auth, requireAdmin, async (req, res) => {
  try {
    const { couponId } = req.params;

    // Optional: Check if coupon exists before deleting
    const coupon = await prisma.coupon.findUnique({
      where: { id: couponId },
    });

    if (!coupon) {
      return res.status(404).json({ message: "Coupon not found" });
    }

    // Hard delete
    await prisma.coupon.delete({
      where: { id: couponId },
    });

    res.json({ message: "Coupon deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
