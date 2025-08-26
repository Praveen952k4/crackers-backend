const express = require("express");
const { auth, requireCustomer } = require("../middleware/auth");
const { prisma } = require("../lib/prisma");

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

    // Get available dropoff points
    const dropoffPoints = await prisma.dropoffPoint.findMany({
      where: {
        isActive: true,
        status: "active",
      },
      select: {
        id: true,
        name: true,
        address: true,
        landmark: true,
        city: true,
        state: true,
        pincode: true,
        contactNumber: true,
        transporters: {
          where: {
            isActive: true,
          },
          select: {
            transporterId: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    // Check if there are available dropoff points
    if (dropoffPoints.length === 0) {
      return res.status(400).json({
        message:
          "No active dropoff points available for delivery. Please try again later.",
        cartItems,
      });
    }

    res.json({
      cartItems,
      dropoffPoints,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get available dropoff points
router.get("/dropoff-points", auth, requireCustomer, async (req, res) => {
  try {
    const { city, pincode } = req.query;

    const where = {
      isActive: true,
      status: "active",
      ...(city ? { city: { contains: city, mode: "insensitive" } } : {}),
      ...(pincode
        ? { pincode: { contains: pincode, mode: "insensitive" } }
        : {}),
    };

    const dropoffPoints = await prisma.dropoffPoint.findMany({
      where,
      select: {
        id: true,
        name: true,
        address: true,
        landmark: true,
        city: true,
        state: true,
        pincode: true,
        contactNumber: true,
        transporters: {
          where: {
            isActive: true,
          },
          select: {
            transporterId: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    res.json({
      dropoffPoints,
      count: dropoffPoints.length,
      message:
        "Select a dropoff point for your delivery. All orders must be delivered to a dropoff point.",
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Checkout: create order from cart
router.post("/checkout", auth, requireCustomer, async (req, res) => {
  try {
    const { selectedSupplier, couponCode, dropoffPointId } = req.body;

    if (!selectedSupplier)
      return res.status(400).json({ message: "Supplier is required" });

    // Validate that dropoffPointId is provided
    if (!dropoffPointId) {
      return res.status(400).json({
        message: "Dropoff point is required for delivery",
      });
    }

    // Validate dropoff point exists and is active
    const dropoffPoint = await prisma.dropoffPoint.findUnique({
      where: { id: dropoffPointId },
    });

    if (!dropoffPoint) {
      return res
        .status(400)
        .json({ message: "Selected dropoff point not found" });
    }

    if (dropoffPoint.status !== "active" || !dropoffPoint.isActive) {
      return res
        .status(400)
        .json({ message: "Selected dropoff point is not currently active" });
    }

    // Validate supplier
    const supplier = await prisma.supplier.findUnique({
      where: {
        id: selectedSupplier,
      },
      include: {
        user: true,
      },
    });

    if (!supplier) {
      return res.status(400).json({ message: "Supplier not found" });
    }

    if (supplier.user.isBlacklisted || !supplier.user.isFullyRegistered) {
      return res
        .status(400)
        .json({ message: "Supplier is not available for orders" });
    }

    // Get customer profile with associated user data
    console.log("User data:", JSON.stringify(req.user)); // Debug user data with full object stringified

    if (!req.user || !req.user.userId) {
      return res.status(400).json({ message: "User ID not found in request" });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
      include: { user: true },
    });
    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    const cartItems = await prisma.cart.findMany({
      where: { customerId: customer.id },
      include: { product: true },
    });
    if (!cartItems.length)
      return res.status(400).json({ message: "Cart is empty" });

    let subtotal = 0;
    const orderItemsData = [];

    // Gather supplier prices and calculate subtotal
    for (const item of cartItems) {
      const supplierPrice = await prisma.supplierPrice.findFirst({
        where: {
          productId: item.productId,
          supplierId: supplier.id,
          isAvailable: true,
        },
      });
      if (!supplierPrice)
        return res.status(400).json({
          message: `Product ${item.product.name} not available from selected supplier`,
        });

      const lineTotal = supplierPrice.price * item.quantity;
      subtotal += lineTotal;

      orderItemsData.push({
        product: { connect: { id: item.productId } },
        quantity: item.quantity,
        price: supplierPrice.price,
        supplier: { connect: { id: supplier.id } },
      });
    }

    // Coupon handling
    let discount = 0;
    let couponToUpdate = null;
    if (couponCode) {
      const code = couponCode.toUpperCase();
      const coupon = await prisma.coupon.findUnique({ where: { code } });
      const now = new Date();
      if (
        coupon &&
        coupon.isActive &&
        now >= coupon.startDate &&
        now <= coupon.endDate &&
        (coupon.usageLimit === -1 || coupon.usedCount < coupon.usageLimit)
      ) {
        discount =
          coupon.discountType === "fixed"
            ? coupon.discountValue
            : Math.min(
                (subtotal * coupon.discountValue) / 100,
                coupon.maxDiscount || Infinity
              );
        discount = Math.min(discount, subtotal);
        couponToUpdate = coupon;
      }
    }

    const totalAmount = subtotal - discount;

    // Generate unique order code
    const generateOrderCode = () => {
      const d = new Date();
      const y = d.getFullYear().toString().slice(-2);
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const suffix = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
      return `ORD${y}${m}${day}${suffix}`;
    };

    // Transaction: create order, order items, increment coupon usage, delete cart
    const order = await prisma.$transaction(async (tx) => {
      let createdOrder;
      for (let i = 0; i < 5; i++) {
        // retry to avoid duplicate order codes
        const orderCode = generateOrderCode();
        try {
          createdOrder = await tx.order.create({
            data: {
              orderCode,
              customerUserId: customer.id,
              supplierUserId: supplier.id,
              customerName: customer.user?.name || "Customer",
              customerMobile: customer.user?.phoneNumber || "",
              customerWhatsapp: customer.whatsappNumber || "",
              customerEmail: customer.user?.email || "",
              deliveryAddress: `Dropoff Point: ${dropoffPoint.name}`,
              // Connect dropoff point
              dropoffPoint: { connect: { id: dropoffPointId } },
              subtotal,
              discount,
              couponCode: couponCode ? couponCode.toUpperCase() : null,
              totalAmount,
              items: {
                create: orderItemsData,
              },
              status: "pending",
            },
            include: {
              items: {
                include: {
                  product: true,
                  supplier: true,
                },
              },
            },
          });
          break;
        } catch (e) {
          if (i === 4) throw e;
        }
      }

      if (couponToUpdate) {
        await tx.coupon.update({
          where: { id: couponToUpdate.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      await tx.cart.deleteMany({ where: { customerId: customer.id } });

      return createdOrder;
    });

    res.json({ message: "Order placed successfully", order });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
