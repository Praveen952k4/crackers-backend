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

// Compare vendors for products
router.post("/compare-vendors", auth, requireCustomer, async (req, res) => {
  try {
    // Get customer's cart items
    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });
    if (!customer) {
      return res.status(404).json({ message: "Customer profile not found" });
    }

    // Get products from cart
    const cartItems = await prisma.cart.findMany({
      where: { customerId: customer.id },
      select: { productId: true },
    });

    if (cartItems.length === 0) {
      return res.status(400).json({ message: "Cart is empty" });
    }

    const productIds = cartItems.map((item) => item.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, isActive: true },
      include: {
        supplierPrices: {
          include: {
            supplier: {
              include: {
                user: {
                  select: {
                    id: true,
                    phoneNumber: true,
                  },
                },
              },
            },
          },
        },
        productCategory: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    const comparisonData = await Promise.all(
      products.map(async (product) => {
        const suppliers = await prisma.supplier.findMany({
          where: {
            supplierPrices: {
              some: {
                productId: product.id,
                isAvailable: true,
              },
            },
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                phoneNumber: true,
              },
            },
            supplierPrices: {
              where: {
                productId: product.id,
                isAvailable: true,
              },
            },
          },
        });

        return {
          product: {
            id: product.id,
            name: product.name,
            category: product.productCategory?.name,
            price: {
              mrp: product.originalMRP,
              min:
                product.supplierPrices.length > 0
                  ? Math.min(...product.supplierPrices.map((sp) => sp.price))
                  : product.originalMRP,
              max:
                product.supplierPrices.length > 0
                  ? Math.max(...product.supplierPrices.map((sp) => sp.price))
                  : product.originalMRP,
            },
          },
          vendors: suppliers
            .map((supplier) => ({
              supplierId: supplier.id,
              supplierName: supplier.user.name,
              shopName: supplier.shopName,
              activeYears: supplier.activeYears,
              brandsProvided: supplier.brandsProvided,
              rating: supplier.rating || null,
              price: supplier.supplierPrices[0].price,
              contactNumber: supplier.user.phoneNumber,
            }))
            .sort((a, b) => a.price - b.price),
        };
      })
    );

    res.json(comparisonData);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
