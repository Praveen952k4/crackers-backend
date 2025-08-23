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
    const { productIds } = req.body;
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

    const comparisonData = products.map((product) => ({
      product: {
        id: product.id,
        name: product.name,
        category: product.category,
        originalMRP: product.originalMRP,
      },
      vendors: (product.supplierPrices || [])
        .filter((sp) => sp.isAvailable)
        .map((sp) => ({
          supplierId: sp.supplier.user.id,
          shopName: sp.supplier.shopName,
          activeYears: sp.supplier.activeYears,
          brandsProvided: sp.supplier.brandsProvided,
          price: sp.price,
          contactNumber: sp.supplier.user.phoneNumber,
        }))
        .sort((a, b) => a.price - b.price),
    }));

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
      items,
      customerName,
      customerMobile,
      customerWhatsapp,
      customerEmail,
      deliveryAddress,
      couponCode,
    } = req.body;

    // Get customer
    const customer = await prisma.customer.findUnique({
      where: { userId: req.user.userId },
      include: {
        user: true,
      },
    });
    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    // Validate supplier
    const supplier = await prisma.user.findFirst({
      where: {
        id: selectedSupplierId,
        role: "supplier",
        isBlacklisted: false,
      },
      include: {
        supplier: true,
      },
    });
    if (!supplier || !supplier.supplier)
      return res.status(400).json({ message: "Invalid supplier selected" });

    // Gather products and supplier prices
    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const product = await prisma.product.findUnique({
        where: { id: item.productId },
      });
      if (!product)
        return res
          .status(400)
          .json({ message: `Product ${item.productId} not found` });

      const supplierPrice = await prisma.supplierPrice.findUnique({
        where: {
          productId_supplierUserId: {
            productId: item.productId,
            supplierUserId: selectedSupplier,
          },
        },
      });
      if (!supplierPrice || !supplierPrice.isAvailable)
        return res
          .status(400)
          .json({ message: "Product not available from selected supplier" });

      const lineTotal = supplierPrice.price * item.quantity;
      subtotal += lineTotal;
      orderItems.push({
        productId: item.productId,
        quantity: item.quantity,
        price: supplierPrice.price,
        supplierUserId: selectedSupplier,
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
              customerUserId: req.user.userId,
              selectedSupplierUserId: selectedSupplier,
              customerDetails,
              subtotal,
              discount,
              couponCode: couponCode ? String(couponCode).toUpperCase() : null,
              totalAmount,
              items: { createMany: { data: orderItems } },
            },
            select: {
              id: true,
              orderCode: true,
              totalAmount: true,
              status: true,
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

    res
      .status(201)
      .json({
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
      ...(supplier ? { selectedSupplierUserId: supplier } : {}),
    };
    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          customer: { select: { accountInfo: true, id: true } },
          selectedSupplier: {
            select: { supplierInfo: true, accountInfo: true, id: true },
          },
          items: {
            include: { product: { select: { name: true, category: true } } },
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
    const orders = await prisma.order.findMany({
      where: { customerUserId: req.user.userId },
      include: {
        selectedSupplier: {
          select: { supplierInfo: true, accountInfo: true, id: true },
        },
        items: {
          include: { product: { select: { name: true, category: true } } },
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
    const orders = await prisma.order.findMany({
      where: { selectedSupplierUserId: req.user.userId },
      include: {
        customer: { select: { accountInfo: true, id: true } },
        items: {
          include: { product: { select: { name: true, category: true } } },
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
        customer: { select: { accountInfo: true, id: true } },
        selectedSupplier: {
          select: { supplierInfo: true, accountInfo: true, id: true },
        },
        items: {
          include: { product: { select: { name: true, category: true } } },
        },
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
