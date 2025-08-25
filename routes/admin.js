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
                  category: true,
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
      user: {
        role: "supplier",
      },
      ...(search
        ? {
            OR: [
              { user: { name: { contains: search, mode: "insensitive" } } },
              { user: { email: { contains: search, mode: "insensitive" } } },
              {
                user: {
                  phoneNumber: { contains: search, mode: "insensitive" },
                },
              },
              { shopName: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [suppliers, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phoneNumber: true,
              isActive: true,
              isBlacklisted: true,
              createdAt: true,
            },
          },
          supplierPrices: {
            select: {
              price: true,
              isAvailable: true,
              product: {
                select: {
                  name: true,
                  category: true,
                },
              },
            },
          },
        },
        orderBy: { user: { createdAt: "desc" } },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.supplier.count({ where }),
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
    const {
      name,
      email,
      phoneNumber,
      password,
      shopName,
      shopAddress,
      activeYears,
      brandsProvided,
    } = req.body;

    // Check for existing user
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: email || null }, { phoneNumber: phoneNumber || null }],
      },
    });

    if (existing) {
      return res.status(400).json({ message: "User already exists" });
    }

    const bcrypt = require("bcryptjs");
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user and supplier profile in a transaction
    const result = await prisma.$transaction(async (prisma) => {
      const user = await prisma.user.create({
        data: {
          name,
          email,
          phoneNumber,
          password: hashedPassword,
          role: "supplier",
          isFullyRegistered: true,
        },
      });

      const supplier = await prisma.supplier.create({
        data: {
          id: user.id,
          shopName,
          shopAddress,
          activeYears: parseInt(activeYears) || 0,
          brandsProvided: brandsProvided || [],
        },
      });

      return { user, supplier };
    });

    res.status(201).json({
      message: "Supplier registered successfully",
      supplier: {
        ...result.user,
        supplier: result.supplier,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update supplier
router.put("/suppliers/:supplierId", auth, requireAdmin, async (req, res) => {
  try {
    const {
      name,
      email,
      phoneNumber,
      shopName,
      shopAddress,
      activeYears,
      brandsProvided,
      isBlacklisted,
    } = req.body;

    const result = await prisma.$transaction(async (prisma) => {
      const user = await prisma.user.update({
        where: { id: req.params.supplierId },
        data: {
          name,
          email,
          phoneNumber,
          isBlacklisted:
            isBlacklisted !== undefined ? isBlacklisted : undefined,
        },
      });

      const supplier = await prisma.supplier.update({
        where: { id: req.params.supplierId },
        data: {
          shopName,
          shopAddress,
          activeYears: activeYears ? parseInt(activeYears) : undefined,
          brandsProvided: brandsProvided || undefined,
        },
      });

      return { user, supplier };
    });

    res.json({
      message: "Supplier updated successfully",
      supplier: {
        ...result.user,
        supplier: result.supplier,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// ==================== PRODUCT MANAGEMENT ====================

// Get all product categories
router.get("/product-categories", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;
    const where = {
      ...(search
        ? {
            name: { contains: search, mode: "insensitive" },
          }
        : {}),
    };

    const [categories, total] = await Promise.all([
      prisma.productCategory.findMany({
        where,
        include: {
          _count: {
            select: {
              products: true,
            },
          },
        },
        orderBy: { name: "asc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.productCategory.count({ where }),
    ]);

    res.json({
      categories,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get a single product category
router.get("/product-categories/:id", auth, requireAdmin, async (req, res) => {
  try {
    const category = await prisma.productCategory.findUnique({
      where: { id: req.params.id },
      include: {
        products: {
          select: {
            id: true,
            name: true,
            image: true,
            originalMRP: true,
            isActive: true,
          },
        },
      },
    });

    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }

    res.json({ category });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Add new product category
router.post("/product-categories", auth, requireAdmin, async (req, res) => {
  try {
    const { name, image, isActive } = req.body;

    const category = await prisma.productCategory.create({
      data: {
        name,
        image,
        isActive: isActive === undefined ? true : isActive,
      },
    });

    res.status(201).json({
      message: "Product category created successfully",
      category,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update product category
router.put("/product-categories/:id", auth, requireAdmin, async (req, res) => {
  try {
    const { name, image, isActive } = req.body;

    const category = await prisma.productCategory.update({
      where: { id: req.params.id },
      data: {
        name,
        image,
        isActive,
      },
    });

    res.json({
      message: "Product category updated successfully",
      category,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Delete product category
router.delete(
  "/product-categories/:id",
  auth,
  requireAdmin,
  async (req, res) => {
    try {
      // Check if category has products
      const productsCount = await prisma.product.count({
        where: { categoryId: req.params.id },
      });

      if (productsCount > 0) {
        return res.status(400).json({
          message: `Cannot delete category as it is associated with ${productsCount} products`,
          suggestion:
            "Update or remove these products before deleting this category",
        });
      }

      await prisma.productCategory.delete({
        where: { id: req.params.id },
      });

      res.json({ message: "Product category deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Get all products
router.get("/products", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, categoryId, search } = req.query;
    const where = {
      ...(categoryId ? { categoryId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          supplierPrices: true,
          productCategory: {
            select: {
              id: true,
              name: true,
              image: true,
            },
          },
        },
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
      categoryId,
      description,
      originalMRP,
      image,
      youtubeUrl,
      stock,
    } = req.body;

    // Validate category if provided
    if (categoryId) {
      const productCategory = await prisma.productCategory.findUnique({
        where: { id: categoryId },
      });

      if (!productCategory) {
        return res.status(400).json({ message: "Product category not found" });
      }
    }

    const product = await prisma.product.create({
      data: {
        name,
        ...(categoryId && { productCategory: { connect: { id: categoryId } } }),
        description,
        originalMRP: Number(originalMRP),
        image,
        youtubeUrl,
        stock: stock ? Number(stock) : undefined,
      },
      include: {
        productCategory: true,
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
      categoryId,
      description,
      originalMRP,
      image,
      youtubeUrl,
      isActive,
      stock,
    } = req.body;

    // Validate category if provided
    if (categoryId) {
      const productCategory = await prisma.productCategory.findUnique({
        where: { id: categoryId },
      });

      if (!productCategory) {
        return res.status(400).json({ message: "Product category not found" });
      }
    }

    const product = await prisma.product.update({
      where: { id: req.params.productId },
      data: {
        name,
        ...(categoryId && { productCategory: { connect: { id: categoryId } } }),
        ...(categoryId === null && { productCategory: { disconnect: true } }),
        description,
        originalMRP: originalMRP ? Number(originalMRP) : undefined,
        image,
        youtubeUrl,
        isActive,
        stock: stock ? Number(stock) : undefined,
      },
      include: {
        productCategory: true,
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
        include: {
          createdBy: { select: { id: true, name: true, email: true } },
        },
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
        include: {
          repliedBy: { select: { id: true, name: true, email: true } },
        },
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

    const where = {
      role: "customer",
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
              { phoneNumber: { contains: search, mode: "insensitive" } },
              {
                customer: {
                  whatsappNumber: { contains: search, mode: "insensitive" },
                },
              },
            ],
          }
        : {}),
    };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: {
          customer: true,
          ordersPlaced: {
            take: 5,
            orderBy: { createdAt: "desc" },
            include: {
              items: {
                include: {
                  product: {
                    select: {
                      name: true,
                      category: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.user.count({ where }),
    ]);

    const customers = users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      whatsappNumber: user.customer?.whatsappNumber,
      addresses: user.customer?.addresses || [],
      isFullyRegistered: user.isFullyRegistered,
      createdAt: user.createdAt,
      orders: user.ordersPlaced,
    }));

    res.json({
      customers,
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
          order: {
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
            },
          },
          transporter: {
            select: {
              id: true,
              name: true,
              phoneNumber: true,
              transporter: true,
            },
          },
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
      transporterUserId,
      numberOfCartons,
      destination,
      pickupPoint,
      customerName,
      customerContactNumber,
      dropoffPointId,
    } = req.body;

    // Verify transporter exists and get their info
    const transporterUser = await prisma.user.findFirst({
      where: {
        id: transporterUserId,
        role: "transporter",
      },
      include: {
        transporter: true,
      },
    });

    if (!transporterUser || !transporterUser.transporter) {
      return res.status(404).json({ message: "Transporter not found" });
    }

    // If dropoff point is provided, verify it exists
    if (dropoffPointId) {
      const dropoffPoint = await prisma.dropoffPoint.findUnique({
        where: { id: dropoffPointId },
      });

      if (!dropoffPoint) {
        return res.status(404).json({ message: "Dropoff point not found" });
      }

      // Check if transporter is assigned to this dropoff point
      const isAssigned = await prisma.transporterDropoffPoint.findFirst({
        where: {
          transporterId: transporterUser.transporter.id,
          dropoffPointId: dropoffPointId,
        },
      });

      if (!isAssigned) {
        return res.status(400).json({
          message:
            "This transporter is not assigned to the selected dropoff point",
          suggestion:
            "Either choose a different transporter or a different dropoff point",
        });
      }
    }

    const delivery = await prisma.delivery.create({
      data: {
        order: { connect: { id: orderId } },
        numberOfCartons,
        destination,
        pickupPoint,
        customerName,
        customerContactNumber,
        transporter: { connect: { id: transporterUserId } },
        ...(dropoffPointId && {
          dropoffPoint: { connect: { id: dropoffPointId } },
        }),
      },
      include: {
        order: true,
        transporter: {
          include: {
            transporter: true,
            user: {
              select: {
                name: true,
                phoneNumber: true,
              },
            },
          },
        },
        ...(dropoffPointId && { dropoffPoint: true }),
      },
    });

    res.status(201).json({
      message: "Delivery assigned successfully",
      delivery,
    });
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

// ==================== DROPOFF POINT MANAGEMENT ====================

// Get all dropoff points
router.get("/dropoff-points", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, city, search } = req.query;
    const where = {
      ...(status ? { status } : {}),
      ...(city ? { city: { contains: city, mode: "insensitive" } } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { address: { contains: search, mode: "insensitive" } },
              { landmark: { contains: search, mode: "insensitive" } },
              { city: { contains: search, mode: "insensitive" } },
              { state: { contains: search, mode: "insensitive" } },
              { pincode: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [dropoffPoints, total] = await Promise.all([
      prisma.dropoffPoint.findMany({
        where,
        include: {
          transporters: {
            include: {
              transporter: {
                include: {
                  user: {
                    select: {
                      name: true,
                      phoneNumber: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.dropoffPoint.count({ where }),
    ]);

    res.json({
      dropoffPoints,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get single dropoff point
router.get("/dropoff-points/:id", auth, requireAdmin, async (req, res) => {
  try {
    const dropoffPoint = await prisma.dropoffPoint.findUnique({
      where: { id: req.params.id },
      include: {
        transporters: {
          include: {
            transporter: {
              include: {
                user: {
                  select: {
                    name: true,
                    phoneNumber: true,
                  },
                },
              },
            },
          },
        },
        orders: {
          take: 5,
          orderBy: { createdAt: "desc" },
        },
        deliveries: {
          take: 5,
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!dropoffPoint) {
      return res.status(404).json({ message: "Dropoff point not found" });
    }

    res.json({ dropoffPoint });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Create a new dropoff point
router.post("/dropoff-points", auth, requireAdmin, async (req, res) => {
  try {
    const {
      name,
      address,
      landmark,
      city,
      state,
      pincode,
      contactNumber,
      coordinates,
      status,
    } = req.body;

    const dropoffPoint = await prisma.dropoffPoint.create({
      data: {
        name,
        address,
        landmark,
        city,
        state,
        pincode,
        contactNumber,
        coordinates,
        status: status || "active",
      },
    });

    res.status(201).json({
      message: "Dropoff point created successfully",
      dropoffPoint,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update a dropoff point
router.put("/dropoff-points/:id", auth, requireAdmin, async (req, res) => {
  try {
    const {
      name,
      address,
      landmark,
      city,
      state,
      pincode,
      contactNumber,
      coordinates,
      status,
      isActive,
    } = req.body;

    const dropoffPoint = await prisma.dropoffPoint.update({
      where: { id: req.params.id },
      data: {
        name,
        address,
        landmark,
        city,
        state,
        pincode,
        contactNumber,
        coordinates,
        status,
        isActive: typeof isActive === "boolean" ? isActive : undefined,
      },
    });

    res.json({
      message: "Dropoff point updated successfully",
      dropoffPoint,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Delete a dropoff point
router.delete("/dropoff-points/:id", auth, requireAdmin, async (req, res) => {
  try {
    // Check if dropoff point is being used in any orders or deliveries
    const [ordersUsingDropoff, deliveriesUsingDropoff] = await Promise.all([
      prisma.order.count({
        where: {
          dropoffPointId: req.params.id,
        },
      }),
      prisma.delivery.count({
        where: {
          dropoffPointId: req.params.id,
        },
      }),
    ]);

    if (ordersUsingDropoff > 0 || deliveriesUsingDropoff > 0) {
      return res.status(400).json({
        message:
          "Cannot delete this dropoff point as it is being used in orders or deliveries",
      });
    }

    // First remove any transporter associations
    await prisma.transporterDropoffPoint.deleteMany({
      where: {
        dropoffPointId: req.params.id,
      },
    });

    // Then delete the dropoff point
    await prisma.dropoffPoint.delete({
      where: { id: req.params.id },
    });

    res.json({ message: "Dropoff point deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Assign transporter to dropoff point
router.post(
  "/dropoff-points/:id/assign-transporter",
  auth,
  requireAdmin,
  async (req, res) => {
    try {
      const { transporterId } = req.body;

      // Check if transporter exists
      const transporter = await prisma.transporter.findUnique({
        where: { id: transporterId },
      });

      if (!transporter) {
        return res.status(404).json({ message: "Transporter not found" });
      }

      // Check if dropoff point exists
      const dropoffPoint = await prisma.dropoffPoint.findUnique({
        where: { id: req.params.id },
      });

      if (!dropoffPoint) {
        return res.status(404).json({ message: "Dropoff point not found" });
      }

      // Check if assignment already exists
      const existingAssignment =
        await prisma.transporterDropoffPoint.findUnique({
          where: {
            transporterId_dropoffPointId: {
              transporterId,
              dropoffPointId: req.params.id,
            },
          },
        });

      if (existingAssignment) {
        return res.status(400).json({
          message: "Transporter is already assigned to this dropoff point",
        });
      }

      // Create the assignment
      const assignment = await prisma.transporterDropoffPoint.create({
        data: {
          transporter: { connect: { id: transporterId } },
          dropoffPoint: { connect: { id: req.params.id } },
        },
        include: {
          transporter: {
            include: {
              user: {
                select: {
                  name: true,
                  phoneNumber: true,
                },
              },
            },
          },
          dropoffPoint: true,
        },
      });

      res.status(201).json({
        message: "Transporter assigned to dropoff point successfully",
        assignment,
      });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Remove transporter from dropoff point
router.delete(
  "/dropoff-points/:id/remove-transporter/:transporterId",
  auth,
  requireAdmin,
  async (req, res) => {
    try {
      // Check if assignment exists
      const existingAssignment = await prisma.transporterDropoffPoint.findFirst(
        {
          where: {
            transporterId: req.params.transporterId,
            dropoffPointId: req.params.id,
          },
        }
      );

      if (!existingAssignment) {
        return res.status(404).json({
          message: "Transporter is not assigned to this dropoff point",
        });
      }

      // Delete the assignment
      await prisma.transporterDropoffPoint.delete({
        where: {
          id: existingAssignment.id,
        },
      });

      res.json({
        message: "Transporter removed from dropoff point successfully",
      });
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
      totalDropoffPoints,
      revenueAgg,
      recentOrders,
      recentContacts,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: "pending" } }),
      prisma.user.count({ where: { role: "customer" } }),
      prisma.user.count({ where: { role: "supplier" } }),
      prisma.product.count(),
      prisma.dropoffPoint.count(),
      prisma.order.aggregate({
        _sum: { totalAmount: true },
        where: {
          status: { in: ["confirmed", "packed", "dispatched", "delivered"] },
        },
      }),
      prisma.order.findMany({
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
              supplier: true,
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
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.contact.findMany({
        include: {
          repliedBy: {
            select: {
              name: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);
    res.json({
      statistics: {
        totalOrders,
        pendingOrders,
        totalCustomers,
        totalSuppliers,
        totalProducts,
        totalDropoffPoints,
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
