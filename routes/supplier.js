const express = require("express");
const { auth, requireSupplier } = require("../middleware/auth");
const { prisma } = require("../lib/prisma");

const router = express.Router();

// ==================== PROFILE MANAGEMENT ====================

// Get supplier profile
router.get("/profile", auth, requireSupplier, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      include: {
        supplier: true,
      },
    });
    if (!user || !user.supplier)
      return res.status(404).json({ message: "Supplier profile not found" });

    const profile = {
      id: user.id,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      isFullyRegistered: user.isFullyRegistered,
      shopName: user.supplier.shopName,
      shopAddress: user.supplier.shopAddress,
      activeYears: user.supplier.activeYears,
      brandsProvided: user.supplier.brandsProvided,
    };

    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update supplier profile
router.put("/profile", auth, requireSupplier, async (req, res) => {
  try {
    const { name, shopName, shopAddress, activeYears, brandsProvided } =
      req.body;

    // Update user basic info
    const user = await prisma.user.update({
      where: { id: req.user.userId },
      data: {
        name,
        isFullyRegistered: true,
      },
    });

    // Update supplier specific info
    const supplier = await prisma.supplier.update({
      where: { id: req.user.userId },
      data: {
        shopName,
        shopAddress,
        activeYears,
        brandsProvided,
      },
    });

    res.json({
      message: "Profile updated successfully",
      profile: {
        ...user,
        ...supplier,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// ==================== PRODUCT MANAGEMENT ====================

// Get supplier's products
router.get("/products", auth, requireSupplier, async (req, res) => {
  try {
    const { page = 1, limit = 10, categoryId, search } = req.query;

    const supplier = await prisma.supplier.findUnique({
      where: { id: req.user.userId },
    });

    if (!supplier) {
      return res.status(404).json({ message: "Supplier profile not found" });
    }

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
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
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
      }),
      prisma.product.count({ where }),
    ]);
    const productsWithSupplierPrice = products.map((p) => {
      const sp = (p.supplierPrices || []).find(
        (sp) => sp.supplierId === supplier.id
      );
      const { supplierPrices, ...rest } = p;
      return {
        ...rest,
        supplierPrice: sp ? sp.price : null,
        isAvailable: sp ? sp.isAvailable : false,
      };
    });
    res.json({
      products: productsWithSupplierPrice,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Add product price for supplier
router.post(
  "/products/:productId/price",
  auth,
  requireSupplier,
  async (req, res) => {
    try {
      const { price, isAvailable = true } = req.body;
      const supplier = await prisma.supplier.findUnique({
        where: { id: req.user.userId },
      });
      if (!supplier) {
        return res.status(404).json({ message: "Supplier profile not found" });
      }

      const existing = await prisma.supplierPrice.findFirst({
        where: {
          productId: req.params.productId,
          supplierId: supplier.id,
        },
      });

      if (existing) {
        await prisma.supplierPrice.update({
          where: { id: existing.id },
          data: {
            price: Number(price),
            isAvailable: Boolean(isAvailable),
          },
        });
      } else {
        await prisma.supplierPrice.create({
          data: {
            product: { connect: { id: req.params.productId } },
            supplier: { connect: { id: supplier.id } },
            price: Number(price),
            isAvailable: Boolean(isAvailable),
          },
        });
      }
      const product = await prisma.product.findUnique({
        where: { id: req.params.productId },
        include: { supplierPrices: true },
      });
      res.json({ message: "Product price updated successfully", product });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Update product price
router.put(
  "/products/:productId/price",
  auth,
  requireSupplier,
  async (req, res) => {
    try {
      const { price, isAvailable } = req.body;

      const supplier = await prisma.supplier.findUnique({
        where: { id: req.user.userId },
      });

      if (!supplier) {
        return res.status(404).json({ message: "Supplier profile not found" });
      }

      const existing = await prisma.supplierPrice.findFirst({
        where: {
          productId: req.params.productId,
          supplierId: supplier.id,
        },
      });

      if (!existing)
        return res.status(404).json({ message: "Product price not found" });

      await prisma.supplierPrice.update({
        where: {
          id: existing.id,
        },
        data: {
          price: price !== undefined ? Number(price) : undefined,
          isAvailable:
            typeof isAvailable === "boolean" ? isAvailable : undefined,
        },
      });

      const product = await prisma.product.findUnique({
        where: { id: req.params.productId },
        include: {
          supplierPrices: true,
          productCategory: true,
        },
      });

      res.json({ message: "Product price updated successfully", product });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Remove product price
router.delete(
  "/products/:productId/price",
  auth,
  requireSupplier,
  async (req, res) => {
    try {
      const supplier = await prisma.supplier.findUnique({
        where: { id: req.user.userId },
      });

      if (!supplier) {
        return res.status(404).json({ message: "Supplier profile not found" });
      }

      const existing = await prisma.supplierPrice.findFirst({
        where: {
          productId: req.params.productId,
          supplierId: supplier.id,
        },
      });

      if (!existing)
        return res.status(404).json({ message: "Product price not found" });

      await prisma.supplierPrice.delete({
        where: {
          id: existing.id,
        },
      });

      res.json({ message: "Product price removed successfully" });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// ==================== ORDER MANAGEMENT ====================

// Get supplier's orders
router.get("/orders", auth, requireSupplier, async (req, res) => {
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
router.get("/orders/:orderId", auth, requireSupplier, async (req, res) => {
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
router.patch(
  "/orders/:orderId/status",
  auth,
  requireSupplier,
  async (req, res) => {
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
  }
);

// ==================== DASHBOARD STATISTICS ====================

// Get supplier dashboard statistics
router.get("/dashboard", auth, requireSupplier, async (req, res) => {
  try {
    const supplier = await prisma.supplier.findUnique({
      where: { id: req.user.userId },
    });
    if (!supplier) {
      return res.status(404).json({ message: "Supplier profile not found" });
    }

    const [
      totalOrders,
      pendingOrders,
      confirmedOrders,
      totalProducts,
      revenueAgg,
      recentOrders,
    ] = await Promise.all([
      prisma.order.count({
        where: { supplierUserId: req.user.userId },
      }),
      prisma.order.count({
        where: { supplierUserId: req.user.userId, status: "pending" },
      }),
      prisma.order.count({
        where: { supplierUserId: req.user.userId, status: "confirmed" },
      }),
      prisma.supplierPrice.count({
        where: { supplierId: supplier.id },
      }),
      prisma.order.aggregate({
        _sum: { totalAmount: true },
        where: {
          supplierUserId: req.user.userId,
          status: { in: ["confirmed", "packed", "dispatched", "delivered"] },
        },
      }),
      prisma.order.findMany({
        where: { supplierUserId: req.user.userId },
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
        take: 5,
      }),
    ]);

    // Simple top products by count of order items
    const top = await prisma.orderItem.groupBy({
      by: ["productId"],
      _count: { _all: true },
      where: { order: { supplierUserId: req.user.userId } },
      orderBy: { _count: { _all: "desc" } },
      take: 5,
    });
    const topProducts = await prisma.product.findMany({
      where: { id: { in: top.map((t) => t.productId) } },
      include: {
        productCategory: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    const formattedRecentOrders = recentOrders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      totalAmount: order.totalAmount,
      createdAt: order.createdAt,
      customer: {
        name: order.customer.name,
        email: order.customer.email,
        phoneNumber: order.customer.phoneNumber,
      },
      items: order.items.map((item) => ({
        quantity: item.quantity,
        product: {
          name: item.product.name,
          category: item.product.productCategory?.name,
          price: item.product.originalMRP,
        },
      })),
      dropoffPoint: order.dropoffPoint,
    }));

    res.json({
      statistics: {
        totalOrders,
        pendingOrders,
        confirmedOrders,
        totalProducts,
        totalRevenue: revenueAgg._sum.totalAmount || 0,
      },
      recentOrders: formattedRecentOrders,
      topProducts,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
