const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");
const { sendSmsConfirmation } = require("../../utils/verifynow");

const router = express.Router();

// Get dashboard statistics
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const [
      totalOrders,
      pendingOrders,
      totalCustomers,
      totalSuppliers,
      totalProducts,
      totalDropoffPoints,
      revenueAgg,
      // recentOrders,
      recentContacts,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: "pending" } }),
      prisma.user.count({ where: { role: "customer" } }),
      prisma.user.count({ where: { role: "supplier" } }),
      prisma.product.count(),
      prisma.dropoffPoint.count(),
      prisma.order.aggregate({
        _sum: { totalAmount: true },
        where: {
          status: { in: ["confirmed", "packed", "dispatched", "delivered"] },
        },
      }),
      // prisma.order.findMany({
      //   include: {
      //     customer: {
      //       select: {
      //         name: true,
      //         phoneNumber: true,
      //         email: true,
      //       },
      //     },
      //     supplier: {
      //       select: {
      //         name: true,
      //         phoneNumber: true,
      //         supplier: {
      //           select: {
      //             shopName: true,
      //             shopAddress: true,
      //           },
      //         },
      //       },
      //     },
      //     items: {
      //       include: {
      //         product: {
      //           select: {
      //             name: true,
      //             productCategory: {
      //               select: {
      //                 id: true,
      //                 name: true,
      //               },
      //             },
      //           },
      //         },
      //       },
      //     },
      //   },
      //   orderBy: { createdAt: "desc" },
      //   take: 5,
      // }),
      prisma.contact.findMany({
        include: {
          repliedBy: {
            select: {
              name: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);
    res.json({
      statistics: {
        totalOrders,
        pendingOrders,
        totalCustomers,
        totalSuppliers,
        totalProducts,
        totalDropoffPoints,
        totalRevenue: revenueAgg._sum.totalAmount || 0,
      },
      // recentOrders,
      recentContacts,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Admin SMS test endpoint
router.post("/test-sms", auth, requireAdmin, async (req, res) => {
  try {
    const {
      mobileNumber,
      message,
      countryCode = "91",
      messageType = "PROMOTIONAL",
    } = req.body;

    // Validate required fields
    if (!mobileNumber || !message) {
      return res.status(400).json({
        message: "Missing required fields: mobileNumber, message",
      });
    }

    // Send SMS
    const smsResult = await sendSmsConfirmation({
      countryCode,
      mobileNumber,
      message,
      senderId: "CRKCRZ",
      messageType,
    });

    res.json({
      message: "Admin test SMS sent successfully",
      smsResult,
    });
  } catch (error) {
    console.error("Error sending admin test SMS:", error);
    res.status(500).json({
      message: "Error sending admin test SMS",
      error: error.message,
    });
  }
});

module.exports = router;
