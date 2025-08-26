const express = require("express");
const { auth, requireCustomer } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get customer orders
router.get("/", auth, requireCustomer, async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });
    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    const orders = await prisma.order.findMany({
      where: {
        customerUserId: req.user.userId,
      },
      select: {
        id: true,
        orderCode: true,
        createdAt: true,
        totalAmount: true,
        status: true,
        paymentStatus: true,
        items: {
          select: {
            id: true,
            quantity: true,
            price: true,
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
        supplierUserId: true,
        dropoffPoint: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get order details
router.get("/:orderId", auth, requireCustomer, async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: {
        id: req.params.orderId,
        customerUserId: req.user.userId,
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                description: true,
                image: true,
                productCategory: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
                originalMRP: true,
              },
            },
            supplier: true,
          },
        },
        dropoffPoint: true,
      },
    });

    if (!order) return res.status(404).json({ message: "Order not found" });

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Redirect to cart checkout endpoint
router.post("/checkout", auth, requireCustomer, (req, res) => {
  // Redirect to the new cart checkout endpoint
  res.redirect(307, "/api/customer/cart/checkout");
});

module.exports = router;
