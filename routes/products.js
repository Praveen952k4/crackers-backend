const express = require('express');
const { auth, requireAdmin, requireSupplier } = require('../middleware/auth');
const Product = require('../models/Product');
const User = require('../models/User');

const router = express.Router();

// Get all products (Public)
router.get('/', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      category, 
      search, 
      minPrice, 
      maxPrice, 
      brand,
      sortBy = 'name',
      sortOrder = 'asc'
    } = req.query;
    
    const filter = { isActive: true };
    
    if (category) filter.category = category;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }
    
    // Price filtering
    if (minPrice || maxPrice) {
      filter.originalMRP = {};
      if (minPrice) filter.originalMRP.$gte = parseFloat(minPrice);
      if (maxPrice) filter.originalMRP.$lte = parseFloat(maxPrice);
    }
    
    // Brand filtering
    if (brand) {
      filter['supplierPrices.brandsProvided'] = { $in: [brand] };
    }
    
    const sortOptions = {};
    if (sortBy === 'price') {
      sortOptions.originalMRP = sortOrder === 'desc' ? -1 : 1;
    } else if (sortBy === 'name') {
      sortOptions.name = sortOrder === 'desc' ? -1 : 1;
    } else if (sortBy === 'category') {
      sortOptions.category = sortOrder === 'desc' ? -1 : 1;
    }
    
    const products = await Product.find(filter)
      .populate('supplierPrices.supplier', 'supplierInfo accountInfo')
      .sort(sortOptions)
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await Product.countDocuments(filter);
    
    res.json({
      products,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get product by ID (Public)
router.get('/:productId', async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId)
      .populate('supplierPrices.supplier', 'supplierInfo accountInfo')
      .populate('createdBy', 'accountInfo');
    
    if (!product || !product.isActive) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get product categories (Public)
router.get('/categories/list', async (req, res) => {
  try {
    const categories = await Product.distinct('category', { isActive: true });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get brands list (Public)
router.get('/brands/list', async (req, res) => {
  try {
    const brands = await Product.aggregate([
      { $match: { isActive: true } },
      { $unwind: '$supplierPrices' },
      { $unwind: '$supplierPrices.brandsProvided' },
      { $group: { _id: '$supplierPrices.brandsProvided' } },
      { $sort: { _id: 1 } }
    ]);
    
    const brandList = brands.map(brand => brand._id);
    res.json(brandList);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Add product (Admin)
router.post('/', auth, requireAdmin, async (req, res) => {
  try {
    const { name, category, description, originalMRP, image } = req.body;
    
    const product = new Product({
      name,
      category,
      description,
      originalMRP,
      image,
      createdBy: req.user.userId
    });
    
    await product.save();
    
    res.status(201).json({ message: 'Product added successfully', product });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update product (Admin)
router.put('/:productId', auth, requireAdmin, async (req, res) => {
  try {
    const { name, category, description, originalMRP, image, isActive } = req.body;
    
    const product = await Product.findByIdAndUpdate(
      req.params.productId,
      { name, category, description, originalMRP, image, isActive },
      { new: true }
    );
    
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json({ message: 'Product updated successfully', product });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete product (Admin)
router.delete('/:productId', auth, requireAdmin, async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.productId);
    
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Add supplier price to product (Supplier)
router.post('/:productId/supplier-price', auth, requireSupplier, async (req, res) => {
  try {
    const { price, isAvailable = true } = req.body;
    
    const product = await Product.findById(req.params.productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    // Check if supplier already has a price for this product
    const existingPriceIndex = product.supplierPrices.findIndex(sp => 
      sp.supplier.toString() === req.user.userId
    );
    
    if (existingPriceIndex !== -1) {
      return res.status(400).json({ message: 'Price already exists for this product' });
    }
    
    // Get supplier info
    const supplier = await User.findById(req.user.userId);
    
    product.supplierPrices.push({
      supplier: req.user.userId,
      price,
      isAvailable,
      shopName: supplier.supplierInfo?.shopName,
      activeYears: supplier.supplierInfo?.activeYears,
      brandsProvided: supplier.supplierInfo?.brandsProvided
    });
    
    await product.save();
    
    res.json({ message: 'Supplier price added successfully', product });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update supplier price (Supplier)
router.put('/:productId/supplier-price', auth, requireSupplier, async (req, res) => {
  try {
    const { price, isAvailable } = req.body;
    
    const product = await Product.findById(req.params.productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    const supplierPriceIndex = product.supplierPrices.findIndex(sp => 
      sp.supplier.toString() === req.user.userId
    );
    
    if (supplierPriceIndex === -1) {
      return res.status(404).json({ message: 'Supplier price not found' });
    }
    
    if (price !== undefined) {
      product.supplierPrices[supplierPriceIndex].price = price;
    }
    if (isAvailable !== undefined) {
      product.supplierPrices[supplierPriceIndex].isAvailable = isAvailable;
    }
    
    await product.save();
    
    res.json({ message: 'Supplier price updated successfully', product });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Remove supplier price (Supplier)
router.delete('/:productId/supplier-price', auth, requireSupplier, async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    product.supplierPrices = product.supplierPrices.filter(sp => 
      sp.supplier.toString() !== req.user.userId
    );
    
    await product.save();
    
    res.json({ message: 'Supplier price removed successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
