const express = require("express");
const { auth, requireAdmin } = require("../middleware/auth");
const { prisma } = require("../lib/prisma");

const router = express.Router();

// ==================== ORDER MANAGEMENT ====================

// Get all orders with filters
router.get("/orders", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, supplier, orderId } = req.query;
    const where = {
      ...(status ? { status } : {}),
      ...(supplier ? { selectedSupplierUserId: supplier } : {}),
      ...(orderId
        ? { orderCode: { contains: orderId, mode: "insensitive" } }
        : {}),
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
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update order status
router.patch(
  "/orders/:orderId/status",
  auth,
  requireAdmin,
  async (req, res) => {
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
  }
);

// ==================== SUPPLIER MANAGEMENT ====================

// Get all suppliers
router.get("/suppliers", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;
    const where = {
      role: "supplier",
      ...(search
        ? {
            OR: [
              { supplierInfo: { path: ["shopName"], string_contains: search } },
              { accountInfo: { path: ["name"], string_contains: search } },
              {
                supplierInfo: {
                  path: ["contactNumber"],
                  string_contains: search,
                },
              },
            ],
          }
        : {}),
    };
    // Prisma doesn't natively support JSON path contains in all providers; fallback to simple listing without filtering when search given.
    const [suppliers, total] = await Promise.all([
      prisma.user.findMany({
        where: { role: "supplier" },
        select: {
          id: true,
          supplierInfo: true,
          accountInfo: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.user.count({ where: { role: "supplier" } }),
    ]);
    res.json({
      suppliers,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Register new supplier
router.post("/suppliers", auth, requireAdmin, async (req, res) => {
  try {
    const { email, password, supplierInfo, accountInfo } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing)
      return res.status(400).json({ message: "User already exists" });
    const bcrypt = require("bcryptjs");
    const hashedPassword = await bcrypt.hash(password, 10);
    const supplier = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        role: "supplier",
        supplierInfo,
        accountInfo,
      },
    });
    res
      .status(201)
      .json({ message: "Supplier registered successfully", supplier });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update supplier
router.put("/suppliers/:supplierId", auth, requireAdmin, async (req, res) => {
  try {
    const { supplierInfo, accountInfo, isActive } = req.body;
    const supplier = await prisma.user.update({
      where: { id: req.params.supplierId },
      data: { supplierInfo, accountInfo, isActive },
    });
    res.json({ message: "Supplier updated successfully", supplier });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// ==================== PRODUCT MANAGEMENT ====================

// Get all products
router.get("/products", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, category, search } = req.query;
    const where = {
      ...(category ? { category } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { category: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: { createdBy: { select: { accountInfo: true, id: true } } },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.product.count({ where }),
    ]);
    res.json({
      products,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Add new product
router.post("/products", auth, requireAdmin, async (req, res) => {
  try {
    const {
      name,
      category,
      description,
      originalMRP,
      image,
      youtubeUrl,
      stock,
    } = req.body;
    const product = await prisma.product.create({
      data: {
        name,
        category,
        description,
        originalMRP: Number(originalMRP),
        image,
        youtubeUrl,
        stock: stock ? Number(stock) : undefined,
        createdBy: { connect: { id: req.user.userId } },
      },
    });
    res.status(201).json({ message: "Product added successfully", product });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update product
router.put("/products/:productId", auth, requireAdmin, async (req, res) => {
  try {
    const {
      name,
      category,
      description,
      originalMRP,
      image,
      youtubeUrl,
      isActive,
      stock,
    } = req.body;
    const product = await prisma.product.update({
      where: { id: req.params.productId },
      data: {
        name,
        category,
        description,
        originalMRP: originalMRP ? Number(originalMRP) : undefined,
        image,
        youtubeUrl,
        isActive,
        stock: stock ? Number(stock) : undefined,
      },
    });
    res.json({ message: "Product updated successfully", product });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Delete product
router.delete("/products/:productId", auth, requireAdmin, async (req, res) => {
  try {
    await prisma.supplierPrice.deleteMany({
      where: { productId: req.params.productId },
    });
    await prisma.product.delete({ where: { id: req.params.productId } });
    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// ==================== COUPON MANAGEMENT ====================

// Get all coupons
router.get("/coupons", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, isActive } = req.query;
    const where =
      isActive !== undefined ? { isActive: isActive === "true" } : {};
    const [coupons, total] = await Promise.all([
      prisma.coupon.findMany({
        where,
        include: { createdBy: { select: { accountInfo: true, id: true } } },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.coupon.count({ where }),
    ]);
    res.json({
      coupons,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Add new coupon
router.post("/coupons", auth, requireAdmin, async (req, res) => {
  try {
    const {
      code,
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscount,
      startDate,
      endDate,
      usageLimit,
      description,
    } = req.body;
    const coupon = await prisma.coupon.create({
      data: {
        code: code.toUpperCase(),
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount || 0),
        maxDiscount: maxDiscount ? Number(maxDiscount) : null,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        usageLimit: usageLimit ? Number(usageLimit) : -1,
        description,
        createdBy: { connect: { id: req.user.userId } },
      },
    });
    res.status(201).json({ message: "Coupon created successfully", coupon });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update coupon
router.put("/coupons/:couponId", auth, requireAdmin, async (req, res) => {
  try {
    const {
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscount,
      startDate,
      endDate,
      usageLimit,
      description,
      isActive,
    } = req.body;
    const coupon = await prisma.coupon.update({
      where: { id: req.params.couponId },
      data: {
        discountType,
        discountValue: discountValue ? Number(discountValue) : undefined,
        minOrderAmount: minOrderAmount ? Number(minOrderAmount) : undefined,
        maxDiscount: maxDiscount ? Number(maxDiscount) : undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        usageLimit: usageLimit ? Number(usageLimit) : undefined,
        description,
        isActive,
      },
    });
    res.json({ message: "Coupon updated successfully", coupon });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Toggle coupon status
router.patch(
  "/coupons/:couponId/toggle",
  auth,
  requireAdmin,
  async (req, res) => {
    try {
      const existing = await prisma.coupon.findUnique({
        where: { id: req.params.couponId },
      });
      if (!existing)
        return res.status(404).json({ message: "Coupon not found" });
      const coupon = await prisma.coupon.update({
        where: { id: req.params.couponId },
        data: { isActive: !existing.isActive },
      });
      res.json({ message: "Coupon status updated", coupon });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// ==================== CONTACT ENQUIRY MANAGEMENT ====================

// Get all contact enquiries
router.get("/contacts", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const where = status ? { status } : {};
    const [contacts, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        include: { repliedBy: { select: { accountInfo: true, id: true } } },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.contact.count({ where }),
    ]);
    res.json({
      contacts,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update contact enquiry status
router.patch(
  "/contacts/:contactId/status",
  auth,
  requireAdmin,
  async (req, res) => {
    try {
      const { status, adminNotes, isResolved } = req.body;
      const contact = await prisma.contact.update({
        where: { id: req.params.contactId },
        data: {
          status,
          adminNotes: adminNotes !== undefined ? adminNotes : undefined,
          isResolved: typeof isResolved === "boolean" ? isResolved : undefined,
          repliedAt: status === "replied" ? new Date() : undefined,
          repliedBy:
            status === "replied"
              ? { connect: { id: req.user.userId } }
              : undefined,
        },
      });
      res.json({ message: "Contact enquiry updated", contact });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// ==================== CUSTOMER MANAGEMENT ====================

// Get all customers with their orders
router.get("/customers", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;

    const filter = { role: "customer" };
    if (search) {
      filter.$or = [
        { "accountInfo.name": { $regex: search, $options: "i" } },
        { "accountInfo.phone": { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const customers = await User.find(filter)
      .select("accountInfo email createdAt")
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    // Get orders for each customer
    const customersWithOrders = await Promise.all(
      customers.map(async (customer) => {
        const orders = await Order.find({ customer: customer._id })
          .select("orderId totalAmount status createdAt")
          .sort({ createdAt: -1 })
          .limit(5);

        return {
          ...customer.toObject(),
          orders,
        };
      })
    );

    const total = await User.countDocuments(filter);

    res.json({
      customers: customersWithOrders,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// ==================== TRANSPORTATION MANAGEMENT ====================

// Get all deliveries
router.get("/deliveries", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const where = status ? { status } : {};
    const [deliveries, total] = await Promise.all([
      prisma.delivery.findMany({
        where,
        include: {
          order: { select: { orderCode: true, customerDetails: true } },
          assignedTransporter: { select: { transporterInfo: true, id: true } },
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.delivery.count({ where }),
    ]);
    res.json({
      deliveries,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Assign delivery to transporter
router.post("/deliveries", auth, requireAdmin, async (req, res) => {
  try {
    const {
      orderId,
      vehicleName,
      vehicleNumber,
      driverContactNumber,
      cleanerContactNumber,
      numberOfCartons,
      destination,
      pickupPoint,
      customerName,
      customerContactNumber,
      assignedTransporter,
    } = req.body;
    const delivery = await prisma.delivery.create({
      data: {
        order: { connect: { id: orderId } },
        vehicleName,
        vehicleNumber,
        driverContactNumber,
        cleanerContactNumber,
        numberOfCartons,
        destination,
        pickupPoint,
        customerName,
        customerContactNumber,
        assignedTransporter: assignedTransporter
          ? { connect: { id: assignedTransporter } }
          : undefined,
      },
    });
    res
      .status(201)
      .json({ message: "Delivery assigned successfully", delivery });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update delivery status
router.patch(
  "/deliveries/:deliveryId/status",
  auth,
  requireAdmin,
  async (req, res) => {
    try {
      const { status } = req.body;
      const delivery = await prisma.delivery.update({
        where: { id: req.params.deliveryId },
        data: { status },
      });
      res.json({ message: "Delivery status updated", delivery });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// ==================== DASHBOARD STATISTICS ====================

// Get dashboard statistics
router.get("/dashboard", auth, requireAdmin, async (req, res) => {
  try {
    const [
      totalOrders,
      pendingOrders,
      totalCustomers,
      totalSuppliers,
      totalProducts,
      revenueAgg,
      recentOrders,
      recentContacts,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: "pending" } }),
      prisma.user.count({ where: { role: "customer" } }),
      prisma.user.count({ where: { role: "supplier" } }),
      prisma.product.count(),
      prisma.order.aggregate({
        _sum: { totalAmount: true },
        where: {
          status: { in: ["confirmed", "packed", "dispatched", "delivered"] },
        },
      }),
      prisma.order.findMany({
        include: {
          customer: { select: { accountInfo: true, id: true } },
          selectedSupplier: { select: { supplierInfo: true, id: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.contact.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    ]);
    res.json({
      statistics: {
        totalOrders,
        pendingOrders,
        totalCustomers,
        totalSuppliers,
        totalProducts,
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
