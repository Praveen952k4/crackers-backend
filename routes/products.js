const express = require("express");
const { auth, requireAdmin, requireSupplier } = require("../middleware/auth");
const { prisma } = require("../lib/prisma");

const router = express.Router();

// Get all products (Public)
router.get("/", async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      categoryId,
      search,
      minPrice,
      maxPrice,
      brand,
      sortBy = "name",
      sortOrder = "asc",
    } = req.query;

    const where = {
      isActive: true,
      ...(categoryId ? { categoryId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(minPrice || maxPrice
        ? {
            originalMRP: {
              gte: minPrice ? parseFloat(minPrice) : undefined,
              lte: maxPrice ? parseFloat(maxPrice) : undefined,
            },
          }
        : {}),
    };

    const orderBy =
      sortBy === "price"
        ? { originalMRP: sortOrder === "desc" ? "desc" : "asc" }
        : sortBy === "category"
        ? { productCategory: { name: sortOrder === "desc" ? "desc" : "asc" } }
        : { name: sortOrder === "desc" ? "desc" : "asc" };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          productCategory: {
            select: {
              id: true,
              name: true,
              image: true,
            },
          },
          supplierPrices: {
            include: {
              supplier: {
                select: {
                  shopName: true,
                  activeYears: true,
                  brandsProvided: true,
                  user: {
                    select: {
                      name: true,
                      email: true,
                      phoneNumber: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy,
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.product.count({ where }),
    ]);

    // Optional brand filter via supplierPrices.brandsProvided
    const filtered = brand
      ? products.filter((p) =>
          p.supplierPrices?.some((sp) =>
            (sp.brandsProvided || []).includes(brand)
          )
        )
      : products;

    res.json({
      products: filtered,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get product by ID (Public)
router.get("/:productId", async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.productId },
      include: {
        productCategory: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
        supplierPrices: {
          include: {
            supplier: {
              select: {
                shopName: true,
                activeYears: true,
                brandsProvided: true,
                user: {
                  select: {
                    name: true,
                    email: true,
                    phoneNumber: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!product || !product.isActive) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json(product);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get product categories (Public)
router.get("/categories/list", async (req, res) => {
  try {
    const categories = await prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get brands list (Public)
router.get("/brands/list", async (req, res) => {
  try {
    const rows = await prisma.supplierPrice.findMany({
      where: { isAvailable: true },
      select: { brandsProvided: true },
    });
    const set = new Set();
    rows.forEach((r) => (r.brandsProvided || []).forEach((b) => set.add(b)));
    res.json(Array.from(set).sort());
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Add product (Admin)
router.post("/", auth, requireAdmin, async (req, res) => {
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
        image: image || null,
        youtubeUrl: youtubeUrl || null,
        stock: stock !== undefined ? Number(stock) : undefined,
        // createdBy: { connect: { id: req.user.userId } },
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

// Update product (Admin)
router.put("/:productId", auth, requireAdmin, async (req, res) => {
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
        originalMRP:
          originalMRP !== undefined ? Number(originalMRP) : undefined,
        image,
        youtubeUrl,
        isActive,
        stock: stock !== undefined ? Number(stock) : undefined,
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

// Delete product (Admin)
router.delete("/:productId", auth, requireAdmin, async (req, res) => {
  try {
    await prisma.supplierPrice.deleteMany({
      where: { productId: req.params.productId },
    });
    const product = await prisma.product.delete({
      where: { id: req.params.productId },
    });
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Add supplier price to product (Supplier)
router.post(
  "/:productId/supplier-price",
  auth,
  requireSupplier,
  async (req, res) => {
    try {
      const { price, isAvailable = true } = req.body;
      const product = await prisma.product.findUnique({
        where: { id: req.params.productId },
      });
      if (!product)
        return res.status(404).json({ message: "Product not found" });

      const supplier = await prisma.supplier.findUnique({
        where: { userId: req.user.userId },
      });
      if (!supplier) {
        return res.status(404).json({ message: "Supplier profile not found" });
      }

      try {
        await prisma.supplierPrice.create({
          data: {
            product: { connect: { id: product.id } },
            supplier: { connect: { id: supplier.id } },
            price: Number(price),
            isAvailable: Boolean(isAvailable),
          },
        });
      } catch (e) {
        return res
          .status(400)
          .json({ message: "Price already exists for this product" });
      }

      const updated = await prisma.product.findUnique({
        where: { id: product.id },
        include: { supplierPrices: true },
      });
      res.json({
        message: "Supplier price added successfully",
        product: updated,
      });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Update supplier price (Supplier)
router.put(
  "/:productId/supplier-price",
  auth,
  requireSupplier,
  async (req, res) => {
    try {
      const { price, isAvailable } = req.body;
      const supplier = await prisma.supplier.findUnique({
        where: { userId: req.user.userId },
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
      if (!existing) {
        return res.status(404).json({ message: "Supplier price not found" });
      }

      await prisma.supplierPrice.update({
        where: { id: existing.id },
        data: {
          price: price !== undefined ? Number(price) : undefined,
          isAvailable:
            typeof isAvailable === "boolean" ? isAvailable : undefined,
        },
      });

      const product = await prisma.product.findUnique({
        where: { id: req.params.productId },
        include: { supplierPrices: true },
      });
      res.json({ message: "Supplier price updated successfully", product });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Remove supplier price (Supplier)
router.delete(
  "/:productId/supplier-price",
  auth,
  requireSupplier,
  async (req, res) => {
    try {
      const supplier = await prisma.supplier.findUnique({
        where: { userId: req.user.userId },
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
      if (!existing) {
        return res.status(404).json({ message: "Supplier price not found" });
      }

      await prisma.supplierPrice.delete({
        where: { id: existing.id },
      });
      res.json({ message: "Supplier price removed successfully" });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

module.exports = router;
