const express = require("express");
const {
  auth,
  requireCustomer,
  requireAdmin,
  requireSupplier,
  requireAdminOrSupplier,
} = require("../middleware/auth");
const { prisma } = require("../lib/prisma");

const router = express.Router();

// Compare vendors for products (Customer)
router.post("/compare", auth, requireCustomer, async (req, res) => {
  try {
    // Get customer's cart items
    const customer = await prisma.customer.findUnique({
      where: { userId: req.user.userId },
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
      },
    });

    const comparisonData = await Promise.all(
      products.map(async (product) => {
        const suppliers = await prisma.supplier.findMany({
          where: {
            productPrices: {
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
            productPrices: {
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
            category: product.category,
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
              supplierId: supplier.userId,
              supplierName: supplier.user.name,
              shopName: supplier.shopName,
              activeYears: supplier.activeYears,
              brandsProvided: supplier.brandsProvided,
              rating: supplier.rating || null,
              price: supplier.productPrices[0].price,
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

// Create order (Customer)
router.post("/", auth, requireCustomer, async (req, res) => {
  try {
    const {
      selectedSupplierId,
      customerName,
      customerMobile,
      customerWhatsapp,
      customerEmail,
      deliveryAddress,
      couponCode,
    } = req.body;

    // Get customer and their cart items
    const customer = await prisma.customer.findUnique({
      where: { userId: req.user.userId },
      include: {
        user: true,
        cart: true,
      },
    });

    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    if (customer.cart.length === 0)
      return res.status(400).json({ message: "Cart is empty" });

    // Validate supplier
    const supplier = await prisma.supplier.findFirst({
      where: {
        user: {
          id: selectedSupplierId,
          role: "supplier",
          isBlacklisted: false,
        },
      },
      include: {
        user: true,
      },
    });
    if (!supplier)
      return res.status(400).json({ message: "Invalid supplier selected" });

    // Gather products and supplier prices from cart
    let subtotal = 0;
    const orderItems = [];

    for (const cartItem of customer.cart) {
      const product = await prisma.product.findUnique({
        where: { id: cartItem.productId },
      });
      if (!product)
        return res
          .status(400)
          .json({ message: `Product ${cartItem.productId} not found` });

      const supplierPrice = await prisma.supplierPrice.findFirst({
        where: {
          productId: cartItem.productId,
          supplierId: supplier.supplier.id,
          isAvailable: true,
        },
      });

      if (!supplierPrice)
        return res.status(400).json({
          message: `Product ${product.name} not available from selected supplier`,
        });

      // Check stock availability
      if (product.stock < cartItem.quantity) {
        return res.status(400).json({
          message: `Not enough stock for ${product.name}. Available: ${product.stock}`,
        });
      }

      const lineTotal = supplierPrice.price * cartItem.quantity;
      subtotal += lineTotal;
      orderItems.push({
        product: { connect: { id: cartItem.productId } },
        supplier: { connect: { id: supplier.supplier.id } },
        quantity: cartItem.quantity,
        price: supplierPrice.price,
      });
    }

    // Coupon logic
    let discount = 0;
    let couponToIncrement = null;
    if (couponCode) {
      const code = String(couponCode).toUpperCase();
      const coupon = await prisma.coupon.findUnique({ where: { code } });
      const now = new Date();
      const isValid =
        coupon &&
        coupon.isActive &&
        now >= coupon.startDate &&
        now <= coupon.endDate &&
        (coupon.usageLimit === -1 || coupon.usedCount < coupon.usageLimit);
      if (isValid) {
        discount =
          coupon.discountType === "fixed"
            ? coupon.discountValue
            : Math.min(
                (subtotal * coupon.discountValue) / 100,
                coupon.maxDiscount || Infinity
              );
        discount = Math.min(discount, subtotal);
        couponToIncrement = coupon;
      }
    }

    const totalAmount = subtotal - discount;

    // Generate order code with retry
    const generateOrderCode = () => {
      const d = new Date();
      const y = d.getFullYear().toString().slice(-2);
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const suffix = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
      return `ORD${y}${m}${day}${suffix}`;
    };

    const result = await prisma.$transaction(async (tx) => {
      let orderCode;
      let createdOrder;
      for (let i = 0; i < 5; i++) {
        orderCode = generateOrderCode();
        try {
          createdOrder = await tx.order.create({
            data: {
              orderCode,
              customerUserId: customer.userId,
              supplierUserId: supplier.userId,
              subtotal,
              discount,
              couponCode: couponCode ? String(couponCode).toUpperCase() : null,
              totalAmount,
              status: "pending",
              customerName: customerName || customer.user.name,
              customerMobile: customerMobile || customer.user.phoneNumber,
              customerWhatsapp: customerWhatsapp || customer.whatsappNumber,
              customerEmail: customerEmail || customer.user.email,
              deliveryAddress:
                deliveryAddress ||
                (customer.addresses && customer.addresses[0]) ||
                "",
              items: {
                create: orderItems,
              },
            },
            include: {
              items: {
                include: {
                  product: true,
                  supplier: true,
                },
              },
              customer: {
                include: {
                  user: true,
                },
              },
              supplier: {
                include: {
                  user: true,
                },
              },
            },
          });
          break;
        } catch (e) {
          if (i === 4) throw e;
        }
      }
      if (couponToIncrement) {
        await tx.coupon.update({
          where: { id: couponToIncrement.id },
          data: { usedCount: { increment: 1 } },
        });
      }
      return createdOrder;
    });

    res.status(201).json({
      message: "Order placed successfully",
      order: {
        orderId: result.orderCode,
        totalAmount: result.totalAmount,
        status: result.status,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get all orders (Admin) - Must come before /:orderId routes
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, supplier } = req.query;
    const where = {
      ...(status ? { status } : {}),
      ...(supplier ? { supplierUserId: supplier } : {}),
    };
    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          customer: true,
          supplier: true,
          items: {
            include: {
              product: {
                select: {
                  name: true,
                  category: true,
                  images: true,
                  price: true,
                },
              },
            },
          },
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
      currentPage: page,
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get customer orders
router.get("/my-orders", auth, requireCustomer, async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { userId: req.user.userId },
    });
    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    const orders = await prisma.order.findMany({
      where: { customerId: customer.id },
      include: {
        supplier: {
          include: {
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
                category: true,
                images: true,
                price: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get supplier orders
router.get("/supplier-orders", auth, requireSupplier, async (req, res) => {
  try {
    const supplier = await prisma.supplier.findUnique({
      where: { userId: req.user.userId },
    });
    if (!supplier)
      return res.status(404).json({ message: "Supplier profile not found" });

    const orders = await prisma.order.findMany({
      where: { supplierId: supplier.id },
      include: {
        customer: {
          include: {
            user: {
              select: {
                name: true,
                phoneNumber: true,
                email: true,
              },
            },
          },
        },
        items: {
          include: {
            product: {
              select: {
                name: true,
                category: true,
                images: true,
                price: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get order by ID - Must come after specific routes
router.get("/:orderId", auth, async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.orderId },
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
                id: true,
                name: true,
                category: true,
                description: true,
                images: true,
                price: true,
                specifications: true,
              },
            },
            supplier: true,
          },
        },
        coupon: true,
        delivery: true,
      },
    });
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (
      req.user.role === "customer" &&
      order.customerUserId !== req.user.userId
    ) {
      return res.status(403).json({ message: "Access denied" });
    }
    if (
      req.user.role === "supplier" &&
      order.selectedSupplierUserId !== req.user.userId
    ) {
      return res.status(403).json({ message: "Access denied" });
    }
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update order status (Supplier/Admin)
router.patch(
  "/:orderId/status",
  auth,
  requireAdminOrSupplier,
  async (req, res) => {
    try {
      const { status } = req.body;
      const order = await prisma.order.findUnique({
        where: { id: req.params.orderId },
      });
      if (!order) return res.status(404).json({ message: "Order not found" });
      if (
        req.user.role === "supplier" &&
        order.selectedSupplierUserId !== req.user.userId
      )
        return res.status(403).json({ message: "Access denied" });
      const updated = await prisma.order.update({
        where: { id: req.params.orderId },
        data: { status },
      });
      res.json({ message: "Order status updated", order: updated });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

module.exports = router;
