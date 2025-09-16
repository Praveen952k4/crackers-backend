const express = require("express");
const { auth, requireSupplier } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get supplier's products
router.get("/", auth, requireSupplier, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      categoryId,
      search,
      sortBy = "category",
      sortOrder = "asc",
    } = req.query;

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
              { name: { contains: search } },
              { description: { contains: search } },
            ],
          }
        : {}),
    };

    // Configure sorting based on sortBy parameter
    const orderBy =
      sortBy === "price"
        ? [
            { sellingPrice: sortOrder === "desc" ? "desc" : "asc" },
            { originalMRP: sortOrder === "desc" ? "desc" : "asc" },
          ]
        : sortBy === "category"
        ? { productCategory: { name: sortOrder === "desc" ? "desc" : "asc" } }
        : sortBy === "name"
        ? { name: sortOrder === "desc" ? "desc" : "asc" }
        : { createdAt: sortOrder === "desc" ? "desc" : "asc" };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy,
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
router.post("/:productId/price", auth, requireSupplier, async (req, res) => {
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
});

// Update product price
router.put("/:productId/price", auth, requireSupplier, async (req, res) => {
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
        isAvailable: typeof isAvailable === "boolean" ? isAvailable : undefined,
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
});

// Remove product price
router.delete("/:productId/price", auth, requireSupplier, async (req, res) => {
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
});

// Get all product categories
router.get("/categories", auth, requireSupplier, async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;
    const where = {
      ...(search
        ? {
            name: { contains: search },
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

module.exports = router;
