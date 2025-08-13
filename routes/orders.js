const express = require('express');
const { auth, requireCustomer, requireAdmin, requireSupplier, requireAdminOrSupplier } = require('../middleware/auth');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Coupon = require('../models/Coupon');

const router = express.Router();

// Compare vendors for products (Customer)
router.post('/compare', auth, requireCustomer, async (req, res) => {
  try {
    const { productIds } = req.body;
    
    const products = await Product.find({ 
      _id: { $in: productIds },
      isActive: true 
    }).populate('supplierPrices.supplier', 'supplierInfo accountInfo');
    
    const comparisonData = products.map(product => ({
      product: {
        id: product._id,
        name: product.name,
        category: product.category,
        originalMRP: product.originalMRP
      },
      vendors: product.supplierPrices
        .filter(sp => sp.isAvailable)
        .map(sp => ({
          supplierId: sp.supplier._id,
          shopName: sp.supplier.supplierInfo?.shopName || sp.shopName,
          activeYears: sp.supplier.supplierInfo?.activeYears || sp.activeYears,
          brandsProvided: sp.supplier.supplierInfo?.brandsProvided || sp.brandsProvided,
          price: sp.price,
          contactNumber: sp.supplier.supplierInfo?.contactNumber
        }))
        .sort((a, b) => a.price - b.price)
    }));
    
    res.json(comparisonData);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Create order (Customer)
router.post('/', auth, requireCustomer, async (req, res) => {
  try {
    const { 
      selectedSupplier, 
      items, 
      customerDetails, 
      couponCode 
    } = req.body;
    
    // Validate supplier
    const supplier = await User.findOne({ 
      _id: selectedSupplier, 
      role: 'supplier',
      isActive: true 
    });
    if (!supplier) {
      return res.status(400).json({ message: 'Invalid supplier selected' });
    }
    
    // Calculate totals
    let subtotal = 0;
    const orderItems = [];
    
    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) {
        return res.status(400).json({ message: `Product ${item.productId} not found` });
      }
      
      const supplierPrice = product.supplierPrices.find(sp => 
        sp.supplier.toString() === selectedSupplier
      );
      
      if (!supplierPrice) {
        return res.status(400).json({ message: `Product not available from selected supplier` });
      }
      
      const itemTotal = supplierPrice.price * item.quantity;
      subtotal += itemTotal;
      
      orderItems.push({
        product: item.productId,
        quantity: item.quantity,
        price: supplierPrice.price,
        supplier: selectedSupplier
      });
    }
    
    // Apply coupon if provided
    let discount = 0;
    if (couponCode) {
      const coupon = await Coupon.findOne({ code: couponCode.toUpperCase() });
      if (coupon && coupon.isValid) {
        discount = coupon.calculateDiscount(subtotal);
        coupon.usedCount += 1;
        await coupon.save();
      }
    }
    
    const totalAmount = subtotal - discount;
    
    const order = new Order({
      customer: req.user.userId,
      customerDetails,
      selectedSupplier,
      items: orderItems,
      subtotal,
      discount,
      couponCode,
      totalAmount
    });
    
    await order.save();
    
    res.status(201).json({
      message: 'Order placed successfully',
      order: {
        orderId: order.orderId,
        totalAmount: order.totalAmount,
        status: order.status
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all orders (Admin) - Must come before /:orderId routes
router.get('/', auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, supplier } = req.query;
    
    const filter = {};
    if (status) filter.status = status;
    if (supplier) filter.selectedSupplier = supplier;
    
    const orders = await Order.find(filter)
      .populate('customer', 'accountInfo')
      .populate('selectedSupplier', 'supplierInfo accountInfo')
      .populate('items.product', 'name category')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await Order.countDocuments(filter);
    
    res.json({
      orders,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get customer orders
router.get('/my-orders', auth, requireCustomer, async (req, res) => {
  try {
    const orders = await Order.find({ customer: req.user.userId })
      .populate('selectedSupplier', 'supplierInfo.accountInfo')
      .populate('items.product', 'name category')
      .sort({ createdAt: -1 });
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get supplier orders
router.get('/supplier-orders', auth, requireSupplier, async (req, res) => {
  try {
    const orders = await Order.find({ selectedSupplier: req.user.userId })
      .populate('customer', 'accountInfo')
      .populate('items.product', 'name category')
      .sort({ createdAt: -1 });
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get order by ID - Must come after specific routes
router.get('/:orderId', auth, async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId)
      .populate('customer', 'accountInfo')
      .populate('selectedSupplier', 'supplierInfo accountInfo')
      .populate('items.product', 'name category')
      .populate('delivery');
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    // Check access permissions
    if (req.user.role === 'customer' && order.customer.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    if (req.user.role === 'supplier' && order.selectedSupplier.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update order status (Supplier/Admin)
router.patch('/:orderId/status', auth, requireAdminOrSupplier, async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findById(req.params.orderId);
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    // Supplier can only update their own orders
    if (req.user.role === 'supplier' && order.selectedSupplier.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    order.status = status;
    await order.save();
    
    res.json({ message: 'Order status updated', order });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router; 
