const express = require("express");
const { auth, requireCustomer } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Add item to cart
router.post("/add", auth, requireCustomer, async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    if (!productId || !quantity || quantity <= 0) {
      return res.status(400).json({ message: "Invalid productId or quantity" });
    }

    // Get customer profile
    if (!req.user || !req.user.userId) {
      return res.status(400).json({ message: "User ID not found in request" });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });
    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    // Validate product exists
    const product = await prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) return res.status(400).json({ message: "Product not found" });

    const existing = await prisma.cart.findFirst({
      where: { customerId: customer.id, productId },
    });

    if (existing) {
      await prisma.cart.update({
        where: { id: existing.id },
        data: { quantity: quantity },
      });
    } else {
      await prisma.cart.create({
        data: {
          customerId: customer.id,
          productId,
          quantity,
        },
      });
    }

    res.json({ message: "Item added to cart" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Remove item from cart
router.delete(
  "/remove/:cartItemId",
  auth,
  requireCustomer,
  async (req, res) => {
    try {
      const { cartItemId } = req.params;

      // Get customer profile
      if (!req.user || !req.user.userId) {
        return res
          .status(400)
          .json({ message: "User ID not found in request" });
      }

      const customer = await prisma.customer.findUnique({
        where: { id: req.user.userId },
      });

      if (!customer)
        return res.status(404).json({ message: "Customer profile not found" });

      // Validate cart item exists and belongs to customer
      const cartItem = await prisma.cart.findFirst({
        where: {
          productId: cartItemId,
          customerId: customer.id,
        },
      });

      if (!cartItem)
        return res.status(404).json({ message: "Cart item not found" });

      // Delete cart item
      await prisma.cart.delete({
        where: { id: cartItem.id },
      });

      res.json({ message: "Item removed from cart" });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Get cart items
router.get("/", auth, requireCustomer, async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return res.status(400).json({ message: "User ID not found in request" });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });
    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    // Get cart items
    const cartItems = await prisma.cart.findMany({
      where: { customerId: customer.id },
      select: {
        id: true,
        quantity: true,
        createdAt: true,
        product: {
          select: {
            id: true,
            name: true,
            description: true,
            productCategory: {
              select: {
                id: true,
                name: true,
                image: true,
              },
            },
            image: true,
            originalMRP: true,
            isActive: true,
            youtubeUrl: true,
            stock: true,
            supplierPrices: {
              select: {
                price: true,
                isAvailable: true,
                supplier: {
                  select: {
                    shopName: true,
                    activeYears: true,
                    brandsProvided: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    res.json({
      cartItems,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Redirect checkout to orders/checkout
router.post("/checkout", auth, requireCustomer, (req, res) => {
  // Redirect the request to the checkout endpoint in orders.js
  res.redirect(307, "/api/customer/orders/checkout");
});

module.exports = router;
