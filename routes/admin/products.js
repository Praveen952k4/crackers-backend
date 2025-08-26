const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get all product categories
router.get("/categories", auth, requireAdmin, async (req, res) => {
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
router.get("/categories/:id", auth, requireAdmin, async (req, res) => {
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
router.post("/categories", auth, requireAdmin, async (req, res) => {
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
router.put("/categories/:id", auth, requireAdmin, async (req, res) => {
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
router.delete("/categories/:id", auth, requireAdmin, async (req, res) => {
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
});

// Get all products
router.get("/", auth, requireAdmin, async (req, res) => {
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
router.delete("/:productId", auth, requireAdmin, async (req, res) => {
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

module.exports = router;
