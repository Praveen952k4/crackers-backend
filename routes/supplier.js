const express = require('express');
const { auth, requireSupplier } = require('../middleware/auth');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');

const router = express.Router();

// ==================== PROFILE MANAGEMENT ====================

// Get supplier profile
router.get('/profile', auth, requireSupplier, async (req, res) => {
  try {
    const supplier = await User.findById(req.user.userId)
      .select('-password')
      .populate('supplierInfo');
    
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }
    
    res.json(supplier);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update supplier profile
router.put('/profile', auth, requireSupplier, async (req, res) => {
  try {
    const { supplierInfo, accountInfo } = req.body;
    
    const supplier = await User.findByIdAndUpdate(
      req.user.userId,
      { supplierInfo, accountInfo },
      { new: true }
    ).select('-password');
    
    res.json({ message: 'Profile updated successfully', supplier });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== PRODUCT MANAGEMENT ====================

// Get supplier's products
router.get('/products', auth, requireSupplier, async (req, res) => {
  try {
    const { page = 1, limit = 10, category, search } = req.query;
    
    const filter = {
      'supplierPrices.supplier': req.user.userId
    };
    
    if (category) filter.category = category;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } }
      ];
    }
    
    const products = await Product.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    // Add supplier's price to each product
    const productsWithSupplierPrice = products.map(product => {
      const supplierPrice = product.supplierPrices.find(sp => 
        sp.supplier.toString() === req.user.userId
      );
      
      return {
        ...product.toObject(),
        supplierPrice: supplierPrice ? supplierPrice.price : null,
        isAvailable: supplierPrice ? supplierPrice.isAvailable : false
      };
    });
    
    const total = await Product.countDocuments(filter);
    
    res.json({
      products: productsWithSupplierPrice,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Add product price for supplier
router.post('/products/:productId/price', auth, requireSupplier, async (req, res) => {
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
      // Update existing price
      product.supplierPrices[existingPriceIndex].price = price;
      product.supplierPrices[existingPriceIndex].isAvailable = isAvailable;
    } else {
      // Add new price
      const supplier = await User.findById(req.user.userId);
      product.supplierPrices.push({
        supplier: req.user.userId,
        price,
        isAvailable,
        shopName: supplier.supplierInfo?.shopName,
        activeYears: supplier.supplierInfo?.activeYears,
        brandsProvided: supplier.supplierInfo?.brandsProvided
      });
    }
    
    await product.save();
    
    res.json({ message: 'Product price updated successfully', product });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update product price
router.put('/products/:productId/price', auth, requireSupplier, async (req, res) => {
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
      return res.status(404).json({ message: 'Product price not found' });
    }
    
    if (price !== undefined) {
      product.supplierPrices[supplierPriceIndex].price = price;
    }
    if (isAvailable !== undefined) {
      product.supplierPrices[supplierPriceIndex].isAvailable = isAvailable;
    }
    
    await product.save();
    
    res.json({ message: 'Product price updated successfully', product });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Remove product price
router.delete('/products/:productId/price', auth, requireSupplier, async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    product.supplierPrices = product.supplierPrices.filter(sp => 
      sp.supplier.toString() !== req.user.userId
    );
    
    await product.save();
    
    res.json({ message: 'Product price removed successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== ORDER MANAGEMENT ====================

// Get supplier's orders
router.get('/orders', auth, requireSupplier, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, search } = req.query;
    
    const filter = { selectedSupplier: req.user.userId };
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { orderId: { $regex: search, $options: 'i' } },
        { 'customerDetails.name': { $regex: search, $options: 'i' } },
        { 'customerDetails.mobile': { $regex: search, $options: 'i' } }
      ];
    }
    
    const orders = await Order.find(filter)
      .populate('customer', 'accountInfo')
      .populate('items.product', 'name category')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await Order.countDocuments(filter);
    
    res.json({
      orders,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get order by ID
router.get('/orders/:orderId', auth, requireSupplier, async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.orderId,
      selectedSupplier: req.user.userId
    })
    .populate('customer', 'accountInfo')
    .populate('items.product', 'name category')
    .populate('delivery');
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update order status
router.patch('/orders/:orderId/status', auth, requireSupplier, async (req, res) => {
  try {
    const { status } = req.body;
    
    const order = await Order.findOneAndUpdate(
      {
        _id: req.params.orderId,
        selectedSupplier: req.user.userId
      },
      { status },
      { new: true }
    ).populate('customer', 'accountInfo');
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    res.json({ message: 'Order status updated successfully', order });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== DASHBOARD STATISTICS ====================

// Get supplier dashboard statistics
router.get('/dashboard', auth, requireSupplier, async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments({ selectedSupplier: req.user.userId });
    const pendingOrders = await Order.countDocuments({ 
      selectedSupplier: req.user.userId, 
      status: 'pending' 
    });
    const confirmedOrders = await Order.countDocuments({ 
      selectedSupplier: req.user.userId, 
      status: 'confirmed' 
    });
    const totalProducts = await Product.countDocuments({
      'supplierPrices.supplier': req.user.userId
    });
    
    const totalRevenue = await Order.aggregate([
      { 
        $match: { 
          selectedSupplier: req.user.userId,
          status: { $in: ['confirmed', 'packed', 'dispatched', 'delivered'] }
        } 
      },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    
    const recentOrders = await Order.find({ selectedSupplier: req.user.userId })
      .populate('customer', 'accountInfo')
      .sort({ createdAt: -1 })
      .limit(5);
    
    const topProducts = await Product.aggregate([
      { $match: { 'supplierPrices.supplier': req.user.userId } },
      { $unwind: '$supplierPrices' },
      { $match: { 'supplierPrices.supplier': req.user.userId } },
      {
        $lookup: {
          from: 'orders',
          localField: '_id',
          foreignField: 'items.product',
          as: 'orders'
        }
      },
      {
        $addFields: {
          orderCount: { $size: '$orders' }
        }
      },
      { $sort: { orderCount: -1 } },
      { $limit: 5 }
    ]);
    
    res.json({
      statistics: {
        totalOrders,
        pendingOrders,
        confirmedOrders,
        totalProducts,
        totalRevenue: totalRevenue[0]?.total || 0
      },
      recentOrders,
      topProducts
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
