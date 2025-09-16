const express = require("express");
const { prisma } = require("../lib/prisma");

const router = express.Router();

// Helper function to convert relative image paths to absolute URLs
function addImageUrls(data, req) {
  const baseUrl = `${req.protocol}://${req.get("host")}`;

  // Handle single product
  if (!Array.isArray(data)) {
    if (data.image && !data.image.startsWith("http")) {
      data.image = `${baseUrl}${data.image.startsWith("/") ? "" : "/"}${
        data.image
      }`;
    }
    if (
      data.productCategory &&
      data.productCategory.image &&
      !data.productCategory.image.startsWith("http")
    ) {
      data.productCategory.image = `${baseUrl}${
        data.productCategory.image.startsWith("/") ? "" : "/"
      }${data.productCategory.image}`;
    }
    return data;
  }

  // Handle array of products
  return data.map((item) => {
    if (item.image && !item.image.startsWith("http")) {
      item.image = `${baseUrl}${item.image.startsWith("/") ? "" : "/"}${
        item.image
      }`;
    }
    if (
      item.productCategory &&
      item.productCategory.image &&
      !item.productCategory.image.startsWith("http")
    ) {
      item.productCategory.image = `${baseUrl}${
        item.productCategory.image.startsWith("/") ? "" : "/"
      }${item.productCategory.image}`;
    }
    return item;
  });
}

// Get all products (Public)
router.get("/", async (req, res) => {
  try {
    const {
      page = 1,
      limit = 24,
      categoryId,
      search,
      minPrice,
      maxPrice,
      sortBy = "category",
      sortOrder = "asc",
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const where = {
      isActive: true,
      ...(categoryId ? { categoryId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { description: { contains: search } },
            ],
          }
        : {}),
      ...(minPrice || maxPrice
        ? {
            OR: [
              {
                sellingPrice: {
                  gte: minPrice ? parseFloat(minPrice) : undefined,
                  lte: maxPrice ? parseFloat(maxPrice) : undefined,
                },
              },
              {
                originalMRP: {
                  gte: minPrice ? parseFloat(minPrice) : undefined,
                  lte: maxPrice ? parseFloat(maxPrice) : undefined,
                },
              },
            ],
          }
        : {}),
    };

    const orderBy =
      sortBy === "price"
        ? [
            { sellingPrice: sortOrder === "desc" ? "desc" : "asc" },
            { originalMRP: sortOrder === "desc" ? "desc" : "asc" },
          ]
        : sortBy === "category"
        ? { productCategory: { name: sortOrder === "desc" ? "desc" : "asc" } }
        : { name: sortOrder === "desc" ? "desc" : "asc" };

    // Fetch products without supplierPrices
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
        },
        orderBy,
        take: limitNum,
        skip: (pageNum - 1) * limitNum,
      }),
      prisma.product.count({ where }),
    ]);

    // Add image URLs
    const productsWithImageUrls = addImageUrls(products, req);

    res.json({
      products: productsWithImageUrls,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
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

    // Add image URLs for categories that have images
    const categoriesWithImageUrls = categories.map((category) => {
      // Create a copy of the category to avoid modifying the original
      const categoryWithUrl = { ...category };

      // Only process image URL if the category has an image
      if (
        categoryWithUrl.image &&
        typeof categoryWithUrl.image === "string" &&
        categoryWithUrl.image.trim() !== ""
      ) {
        // Only add base URL if it's not already a full URL
        if (!categoryWithUrl.image.startsWith("http")) {
          const baseUrl = `${req.protocol}://${req.get("host")}`;
          categoryWithUrl.image = `${baseUrl}${
            categoryWithUrl.image.startsWith("/") ? "" : "/"
          }${categoryWithUrl.image}`;
        }
      }
      // If no image or empty image, keep it as null/undefined (don't modify)

      return categoryWithUrl;
    });

    res.json(categoriesWithImageUrls);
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
      },
    });

    if (!product || !product.isActive) {
      return res.status(404).json({ message: "Product not found" });
    }

    // Add image URLs
    const productWithImageUrls = addImageUrls(product, req);

    res.json(productWithImageUrls);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
