const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");
const {
  productImageUpload,
  categoryImageUpload,
  getImageUrl,
  deleteImage,
} = require("../../utils/imageUpload");

const router = express.Router();

// Get all product categories
router.get("/categories", auth, requireAdmin, async (req, res) => {
  try {
    const { search } = req.query;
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
      }),
      prisma.productCategory.count({ where }),
    ]);

    res.json({
      categories,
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
            sellingPrice: true,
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
router.post(
  "/categories",
  auth,
  requireAdmin,
  categoryImageUpload.single("image"), // Image is optional
  async (req, res) => {
    try {
      const { name, isActive } = req.body;

      if (!name) {
        // If there was an uploaded file, delete it since we're not using it
        if (req.file) {
          deleteImage(`uploads/categories/${req.file.filename}`);
        }
        return res.status(400).json({ message: "Category name is required" });
      }

      // Get image URL if file was uploaded, otherwise set to null (optional)
      const imageUrl = req.file
        ? getImageUrl(req, req.file.filename, "categories")
        : null;

      const category = await prisma.productCategory.create({
        data: {
          name,
          image: imageUrl, // Can be null if no image uploaded
          isActive: isActive === "true" ? true : false,
        },
      });

      res.status(201).json({
        message: "Product category created successfully",
        category,
        imageUploaded: !!req.file,
        note: req.file
          ? "Image uploaded successfully"
          : "Category created without image",
      });
    } catch (error) {
      // If there was an uploaded file and error occurred, delete it
      if (req.file) {
        deleteImage(`uploads/categories/${req.file.filename}`);
      }
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Update product category
router.put(
  "/categories/:id",
  auth,
  requireAdmin,
  categoryImageUpload.single("image"), // Image is optional
  async (req, res) => {
    try {
      const { name, isActive } = req.body;

      // Get existing category to handle old image deletion if needed
      const existingCategory = await prisma.productCategory.findUnique({
        where: { id: req.params.id },
      });

      if (!existingCategory) {
        // If there was an uploaded file, delete it since we're not using it
        if (req.file) {
          deleteImage(`uploads/categories/${req.file.filename}`);
        }
        return res.status(404).json({ message: "Category not found" });
      }

      // Handle image update (optional)
      let imageUrl = existingCategory.image; // Keep existing image by default

      if (req.file) {
        // New image uploaded, get the new URL
        imageUrl = getImageUrl(req, req.file.filename, "categories");

        // Delete old image if it exists and is stored locally
        if (
          existingCategory.image &&
          existingCategory.image.includes("/uploads/categories/")
        ) {
          const oldImageFilename = existingCategory.image.split("/").pop();
          deleteImage(`uploads/categories/${oldImageFilename}`);
        }
      }

      const category = await prisma.productCategory.update({
        where: { id: req.params.id },
        data: {
          name,
          image: imageUrl, // Will be existing image or new image or null
          isActive: isActive === "true" ? true : false,
        },
      });

      res.json({
        message: "Product category updated successfully",
        category,
        imageUploaded: !!req.file,
        note: req.file
          ? "New image uploaded"
          : "Category updated without changing image",
      });
    } catch (error) {
      // If there was an uploaded file and error occurred, delete it
      if (req.file) {
        deleteImage(`uploads/categories/${req.file.filename}`);
      }
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Remove image from product category
router.delete("/categories/:id/image", auth, requireAdmin, async (req, res) => {
  try {
    const category = await prisma.productCategory.findUnique({
      where: { id: req.params.id },
    });

    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }

    // Delete image file if it exists and is stored locally
    if (category.image && category.image.includes("/uploads/categories/")) {
      const imageFilename = category.image.split("/").pop();
      deleteImage(`uploads/categories/${imageFilename}`);
    }

    // Update category to remove image reference
    const updatedCategory = await prisma.productCategory.update({
      where: { id: req.params.id },
      data: { image: null },
    });

    res.json({
      message: "Category image removed successfully",
      category: updatedCategory,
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

    // Get category to access image before deletion
    const category = await prisma.productCategory.findUnique({
      where: { id: req.params.id },
    });

    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }

    // Delete the category
    await prisma.productCategory.delete({
      where: { id: req.params.id },
    });

    // Delete associated image if it exists and is stored locally
    if (category.image && category.image.includes("/uploads/categories/")) {
      const imageFilename = category.image.split("/").pop();
      deleteImage(`uploads/categories/${imageFilename}`);
    }

    res.json({ message: "Product category deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get all products
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 24,
      categoryId,
      search,
      sortBy = "category",
      sortOrder = "asc",
    } = req.query;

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
        orderBy,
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
router.post(
  "/",
  auth,
  requireAdmin,
  productImageUpload.single("image"), // Image is optional
  async (req, res) => {
    try {
      const {
        name,
        categoryId,
        description,
        originalMRP,
        sellingPrice,
        youtubeUrl,
        stock,
      } = req.body;

      // Validate required fields (image is NOT required)
      if (!name || !originalMRP) {
        // If there was an uploaded file, delete it since we're not using it
        if (req.file) {
          deleteImage(`uploads/products/${req.file.filename}`);
        }
        return res.status(400).json({
          message: "Name and originalMRP are required. Image is optional.",
        });
      }

      // Validate category if provided
      if (categoryId) {
        const productCategory = await prisma.productCategory.findUnique({
          where: { id: categoryId },
        });

        if (!productCategory) {
          // If there was an uploaded file, delete it since we're not using it
          if (req.file) {
            deleteImage(`uploads/products/${req.file.filename}`);
          }
          return res
            .status(400)
            .json({ message: "Product category not found" });
        }
      }

      // Get image URL if file was uploaded, otherwise set to null (optional)
      const imageUrl = req.file
        ? getImageUrl(req, req.file.filename, "products")
        : null;

      const product = await prisma.product.create({
        data: {
          name,
          ...(categoryId && {
            productCategory: { connect: { id: categoryId } },
          }),
          description,
          originalMRP: Number(originalMRP),
          sellingPrice: sellingPrice ? Number(sellingPrice) : null,
          image: imageUrl, // Can be null if no image uploaded
          youtubeUrl,
          stock: stock ? Number(stock) : undefined,
        },
        include: {
          productCategory: true,
        },
      });

      res.status(201).json({
        message: "Product added successfully",
        product,
        imageUploaded: !!req.file,
        note: req.file
          ? "Product created with image"
          : "Product created without image",
      });
    } catch (error) {
      // If there was an uploaded file and error occurred, delete it
      if (req.file) {
        deleteImage(`uploads/products/${req.file.filename}`);
      }
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Update product
router.put(
  "/:productId",
  auth,
  requireAdmin,
  productImageUpload.single("image"), // Image is optional
  async (req, res) => {
    try {
      const {
        name,
        categoryId,
        description,
        originalMRP,
        sellingPrice,
        youtubeUrl,
        isActive,
        stock,
      } = req.body;

      // Get existing product to handle old image deletion if needed
      const existingProduct = await prisma.product.findUnique({
        where: { id: req.params.productId },
      });

      if (!existingProduct) {
        // If there was an uploaded file, delete it since we're not using it
        if (req.file) {
          deleteImage(`uploads/products/${req.file.filename}`);
        }
        return res.status(404).json({ message: "Product not found" });
      }

      // Validate category if provided
      if (categoryId) {
        const productCategory = await prisma.productCategory.findUnique({
          where: { id: categoryId },
        });

        if (!productCategory) {
          // If there was an uploaded file, delete it since we're not using it
          if (req.file) {
            deleteImage(`uploads/products/${req.file.filename}`);
          }
          return res
            .status(400)
            .json({ message: "Product category not found" });
        }
      }

      // Handle image update (optional)
      let imageUrl = existingProduct.image; // Keep existing image by default

      if (req.file) {
        // New image uploaded, get the new URL
        imageUrl = getImageUrl(req, req.file.filename, "products");

        // Delete old image if it exists and is stored locally
        if (
          existingProduct.image &&
          existingProduct.image.includes("/uploads/products/")
        ) {
          const oldImageFilename = existingProduct.image.split("/").pop();
          deleteImage(`uploads/products/${oldImageFilename}`);
        }
      }

      const product = await prisma.product.update({
        where: { id: req.params.productId },
        data: {
          name,
          ...(categoryId && {
            productCategory: { connect: { id: categoryId } },
          }),
          ...(categoryId === null && { productCategory: { disconnect: true } }),
          description,
          originalMRP: originalMRP ? Number(originalMRP) : undefined,
          sellingPrice:
            sellingPrice !== undefined
              ? sellingPrice
                ? Number(sellingPrice)
                : null
              : undefined,
          image: imageUrl, // Will be existing image or new image or null
          youtubeUrl,
          isActive,
          stock: stock ? Number(stock) : undefined,
        },
        include: {
          productCategory: true,
        },
      });

      res.json({
        message: "Product updated successfully",
        product,
        imageUploaded: !!req.file,
        note: req.file
          ? "Product updated with new image"
          : "Product updated without changing image",
      });
    } catch (error) {
      // If there was an uploaded file and error occurred, delete it
      if (req.file) {
        deleteImage(`uploads/products/${req.file.filename}`);
      }
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Delete product
router.delete("/:productId", auth, requireAdmin, async (req, res) => {
  try {
    // Get product to access image before deletion
    const product = await prisma.product.findUnique({
      where: { id: req.params.productId },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    // Delete related supplier prices first
    await prisma.supplierPrice.deleteMany({
      where: { productId: req.params.productId },
    });

    // Delete the product
    await prisma.product.delete({
      where: { id: req.params.productId },
    });

    // Delete associated image if it exists and is stored locally
    if (product.image && product.image.includes("/uploads/products/")) {
      const imageFilename = product.image.split("/").pop();
      deleteImage(`uploads/products/${imageFilename}`);
    }

    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Remove image from product
router.delete("/:productId/image", auth, requireAdmin, async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.productId },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    // Delete image file if it exists and is stored locally
    if (product.image && product.image.includes("/uploads/products/")) {
      const imageFilename = product.image.split("/").pop();
      deleteImage(`uploads/products/${imageFilename}`);
    }

    // Update product to remove image reference
    const updatedProduct = await prisma.product.update({
      where: { id: req.params.productId },
      data: { image: null },
      include: {
        productCategory: true,
      },
    });

    res.json({
      message: "Product image removed successfully",
      product: updatedProduct,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
