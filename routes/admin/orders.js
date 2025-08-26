const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get all orders with filters
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, supplier, orderId } = req.query;
    const where = {
      ...(status ? { status } : {}),
      ...(supplier ? { supplierId: supplier } : {}),
      ...(orderId
        ? { orderCode: { contains: orderId, mode: "insensitive" } }
        : {}),
    };
    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          customer: {
            include: {
              user: {
                select: {
                  name: true,
                  email: true,
                  phoneNumber: true,
                },
              },
            },
          },
          supplier: {
            include: {
              user: {
                select: {
                  name: true,
                  email: true,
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
                  originalMRP: true,
                },
              },
            },
          },
          delivery: true,
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.order.count({ where }),
    ]);
    res.json({
      orders,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update order status
router.patch("/:orderId/status", auth, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const order = await prisma.order.update({
      where: { id: req.params.orderId },
      data: { status },
    });
    res.json({ message: "Order status updated", order });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
