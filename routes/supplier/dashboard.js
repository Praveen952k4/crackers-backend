const express = require("express");
const { auth, requireSupplier } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get supplier dashboard statistics
router.get("/", auth, requireSupplier, async (req, res) => {
  try {
    const supplier = await prisma.supplier.findUnique({
      where: { id: req.user.userId },
    });
    if (!supplier) {
      return res.status(404).json({ message: "Supplier profile not found" });
    }

    const [
      totalOrders,
      pendingOrders,
      confirmedOrders,
      totalProducts,
      revenueAgg,
      recentOrders,
    ] = await Promise.all([
      prisma.order.count({
        where: { supplierUserId: req.user.userId },
      }),
      prisma.order.count({
        where: { supplierUserId: req.user.userId, status: "pending" },
      }),
      prisma.order.count({
        where: { supplierUserId: req.user.userId, status: "confirmed" },
      }),
      prisma.supplierPrice.count({
        where: { supplierId: supplier.id },
      }),
      prisma.order.aggregate({
        _sum: { totalAmount: true },
        where: {
          supplierUserId: req.user.userId,
          status: { in: ["confirmed", "packed", "dispatched", "delivered"] },
        },
      }),
      prisma.order.findMany({
        where: { supplierUserId: req.user.userId },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
              phoneNumber: true,
            },
          },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  originalMRP: true,
                  sellingPrice: true,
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
          dropoffPoint: true,
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);

    // Simple top products by count of order items
    const top = await prisma.orderItem.groupBy({
      by: ["productId"],
      _count: { _all: true },
      where: { order: { supplierUserId: req.user.userId } },
      orderBy: { _count: { _all: "desc" } },
      take: 5,
    });
    const topProducts = await prisma.product.findMany({
      where: { id: { in: top.map((t) => t.productId) } },
      include: {
        productCategory: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    const formattedRecentOrders = recentOrders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      totalAmount: order.totalAmount,
      createdAt: order.createdAt,
      customer: {
        name: order.customer.name,
        email: order.customer.email,
        phoneNumber: order.customer.phoneNumber,
      },
      items: order.items.map((item) => ({
        quantity: item.quantity,
        product: {
          name: item.product.name,
          category: item.product.productCategory?.name,
          price: item.product.sellingPrice || item.product.originalMRP,
        },
      })),
      dropoffPoint: order.dropoffPoint,
    }));

    res.json({
      statistics: {
        totalOrders,
        pendingOrders,
        confirmedOrders,
        totalProducts,
        totalRevenue: revenueAgg._sum.totalAmount || 0,
      },
      recentOrders: formattedRecentOrders,
      topProducts,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
