const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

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
      recentOrders,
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
      prisma.order.findMany({
        include: {
          customer: true,
          supplier: {
            include: {
              supplier: true,
              user: {
                select: {
                  name: true,
                  phoneNumber: true,
                },
              },
            },
          },
          items: {
            include: {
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
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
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
      recentOrders,
      recentContacts,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
