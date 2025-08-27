const express = require("express");
const { auth, requireSupplier } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get supplier's orders
router.get("/", auth, requireSupplier, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, search } = req.query;
    const supplier = await prisma.supplier.findUnique({
      where: { id: req.user.userId },
    });
    if (!supplier) {
      return res.status(404).json({ message: "Supplier profile not found" });
    }

    const where = {
      supplierUserId: req.user.userId,
      ...(status ? { status } : {}),
      ...(search
        ? { OR: [{ orderCode: { contains: search, mode: "insensitive" } }] }
        : {}),
    };
    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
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
                  image: true,
                  originalMRP: true,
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

// Get order by ID
router.get("/:orderId", auth, requireSupplier, async (req, res) => {
  try {
    const order = await prisma.order.findFirst({
      where: {
        id: req.params.orderId,
        supplierUserId: req.user.userId,
      },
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
                image: true,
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
        delivery: true,
      },
    });
    if (!order) return res.status(404).json({ message: "Order not found" });
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update order status
router.patch("/:orderId/status", auth, requireSupplier, async (req, res) => {
  try {
    const { status } = req.body;
    const found = await prisma.order.findFirst({
      where: {
        id: req.params.orderId,
        supplierUserId: req.user.userId,
      },
    });
    if (!found) return res.status(404).json({ message: "Order not found" });
    const order = await prisma.order.update({
      where: { id: req.params.orderId },
      data: { status },
    });
    res.json({ message: "Order status updated successfully", order });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
