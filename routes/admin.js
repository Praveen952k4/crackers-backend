const express = require('express');
const { auth, requireAdmin } = require('../middleware/auth');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Coupon = require('../models/Coupon');
const Contact = require('../models/Contact');
const Delivery = require('../models/Delivery');

const router = express.Router();

// ==================== ORDER MANAGEMENT ====================

// Get all orders with filters
router.get('/orders', auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, supplier, customerName, orderId } = req.query;
    
    const filter = {};
    if (status) filter.status = status;
    if (supplier) filter.selectedSupplier = supplier;
    if (orderId) filter.orderId = { $regex: orderId, $options: 'i' };
    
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
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update order status
router.patch('/orders/:orderId/status', auth, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.orderId,
      { status },
      { new: true }
    ).populate('customer selectedSupplier');
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    res.json({ message: 'Order status updated', order });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== SUPPLIER MANAGEMENT ====================

// Get all suppliers
router.get('/suppliers', auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;
    
    const filter = { role: 'supplier' };
    if (search) {
      filter.$or = [
        { 'supplierInfo.shopName': { $regex: search, $options: 'i' } },
        { 'accountInfo.name': { $regex: search, $options: 'i' } },
        { 'supplierInfo.contactNumber': { $regex: search, $options: 'i' } }
      ];
    }
    
    const suppliers = await User.find(filter)
      .select('supplierInfo accountInfo isActive createdAt')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await User.countDocuments(filter);
    
    res.json({
      suppliers,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Register new supplier
router.post('/suppliers', auth, requireAdmin, async (req, res) => {
  try {
    const {
      username,
      email,
      password,
      supplierInfo,
      accountInfo
    } = req.body;
    
    // Check if user already exists
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }
    
    const bcrypt = require('bcryptjs');
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const supplier = new User({
      username,
      email,
      password: hashedPassword,
      role: 'supplier',
      supplierInfo,
      accountInfo
    });
    
    await supplier.save();
    
    res.status(201).json({ message: 'Supplier registered successfully', supplier });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update supplier
router.put('/suppliers/:supplierId', auth, requireAdmin, async (req, res) => {
  try {
    const { supplierInfo, accountInfo, isActive } = req.body;
    
    const supplier = await User.findByIdAndUpdate(
      req.params.supplierId,
      { supplierInfo, accountInfo, isActive },
      { new: true }
    ).select('-password');
    
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }
    
    res.json({ message: 'Supplier updated successfully', supplier });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== PRODUCT MANAGEMENT ====================

// Get all products
router.get('/products', auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, category, search } = req.query;
    
    const filter = {};
    if (category) filter.category = category;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } }
      ];
    }
    
    const products = await Product.find(filter)
      .populate('createdBy', 'accountInfo')
      .sort({ createdAt: -1 })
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

// Add new product
router.post('/products', auth, requireAdmin, async (req, res) => {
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

// Update product
router.put('/products/:productId', auth, requireAdmin, async (req, res) => {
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

// Delete product
router.delete('/products/:productId', auth, requireAdmin, async (req, res) => {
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

// ==================== COUPON MANAGEMENT ====================

// Get all coupons
router.get('/coupons', auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, isActive } = req.query;
    
    const filter = {};
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    
    const coupons = await Coupon.find(filter)
      .populate('createdBy', 'accountInfo')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await Coupon.countDocuments(filter);
    
    res.json({
      coupons,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Add new coupon
router.post('/coupons', auth, requireAdmin, async (req, res) => {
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
      description
    } = req.body;
    
    const coupon = new Coupon({
      code: code.toUpperCase(),
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscount,
      startDate,
      endDate,
      usageLimit,
      description,
      createdBy: req.user.userId
    });
    
    await coupon.save();
    
    res.status(201).json({ message: 'Coupon created successfully', coupon });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update coupon
router.put('/coupons/:couponId', auth, requireAdmin, async (req, res) => {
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
      isActive
    } = req.body;
    
    const coupon = await Coupon.findByIdAndUpdate(
      req.params.couponId,
      {
        discountType,
        discountValue,
        minOrderAmount,
        maxDiscount,
        startDate,
        endDate,
        usageLimit,
        description,
        isActive
      },
      { new: true }
    );
    
    if (!coupon) {
      return res.status(404).json({ message: 'Coupon not found' });
    }
    
    res.json({ message: 'Coupon updated successfully', coupon });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Toggle coupon status
router.patch('/coupons/:couponId/toggle', auth, requireAdmin, async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.couponId);
    
    if (!coupon) {
      return res.status(404).json({ message: 'Coupon not found' });
    }
    
    coupon.isActive = !coupon.isActive;
    await coupon.save();
    
    res.json({ message: 'Coupon status updated', coupon });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== CONTACT ENQUIRY MANAGEMENT ====================

// Get all contact enquiries
router.get('/contacts', auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    
    const filter = {};
    if (status) filter.status = status;
    
    const contacts = await Contact.find(filter)
      .populate('repliedBy', 'accountInfo')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await Contact.countDocuments(filter);
    
    res.json({
      contacts,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update contact enquiry status
router.patch('/contacts/:contactId/status', auth, requireAdmin, async (req, res) => {
  try {
    const { status, adminNotes, isResolved } = req.body;
    
    const updateData = { status };
    if (adminNotes !== undefined) updateData.adminNotes = adminNotes;
    if (isResolved !== undefined) updateData.isResolved = isResolved;
    if (status === 'replied') {
      updateData.repliedAt = new Date();
      updateData.repliedBy = req.user.userId;
    }
    
    const contact = await Contact.findByIdAndUpdate(
      req.params.contactId,
      updateData,
      { new: true }
    );
    
    if (!contact) {
      return res.status(404).json({ message: 'Contact enquiry not found' });
    }
    
    res.json({ message: 'Contact enquiry updated', contact });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== CUSTOMER MANAGEMENT ====================

// Get all customers with their orders
router.get('/customers', auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;
    
    const filter = { role: 'customer' };
    if (search) {
      filter.$or = [
        { 'accountInfo.name': { $regex: search, $options: 'i' } },
        { 'accountInfo.phone': { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    const customers = await User.find(filter)
      .select('accountInfo email createdAt')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    // Get orders for each customer
    const customersWithOrders = await Promise.all(
      customers.map(async (customer) => {
        const orders = await Order.find({ customer: customer._id })
          .select('orderId totalAmount status createdAt')
          .sort({ createdAt: -1 })
          .limit(5);
        
        return {
          ...customer.toObject(),
          orders
        };
      })
    );
    
    const total = await User.countDocuments(filter);
    
    res.json({
      customers: customersWithOrders,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== TRANSPORTATION MANAGEMENT ====================

// Get all deliveries
router.get('/deliveries', auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    
    const filter = {};
    if (status) filter.status = status;
    
    const deliveries = await Delivery.find(filter)
      .populate('order', 'orderId customerDetails')
      .populate('assignedTransporter', 'transporterInfo')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await Delivery.countDocuments(filter);
    
    res.json({
      deliveries,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Assign delivery to transporter
router.post('/deliveries', auth, requireAdmin, async (req, res) => {
  try {
    const {
      orderId,
      vehicleName,
      vehicleNumber,
      driverContactNumber,
      cleanerContactNumber,
      numberOfCartons,
      destination,
      pickupPoint,
      customerName,
      customerContactNumber,
      assignedTransporter
    } = req.body;
    
    const delivery = new Delivery({
      order: orderId,
      vehicleName,
      vehicleNumber,
      driverContactNumber,
      cleanerContactNumber,
      numberOfCartons,
      destination,
      pickupPoint,
      customerName,
      customerContactNumber,
      assignedTransporter
    });
    
    await delivery.save();
    
    // Update order with delivery reference
    await Order.findByIdAndUpdate(orderId, { delivery: delivery._id });
    
    res.status(201).json({ message: 'Delivery assigned successfully', delivery });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update delivery status
router.patch('/deliveries/:deliveryId/status', auth, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    
    const delivery = await Delivery.findByIdAndUpdate(
      req.params.deliveryId,
      { status },
      { new: true }
    );
    
    if (!delivery) {
      return res.status(404).json({ message: 'Delivery not found' });
    }
    
    res.json({ message: 'Delivery status updated', delivery });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== DASHBOARD STATISTICS ====================

// Get dashboard statistics
router.get('/dashboard', auth, requireAdmin, async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    const pendingOrders = await Order.countDocuments({ status: 'pending' });
    const totalCustomers = await User.countDocuments({ role: 'customer' });
    const totalSuppliers = await User.countDocuments({ role: 'supplier' });
    const totalProducts = await Product.countDocuments();
    const totalRevenue = await Order.aggregate([
      { $match: { status: { $in: ['confirmed', 'packed', 'dispatched', 'delivered'] } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    
    const recentOrders = await Order.find()
      .populate('customer', 'accountInfo')
      .populate('selectedSupplier', 'supplierInfo')
      .sort({ createdAt: -1 })
      .limit(5);
    
    const recentContacts = await Contact.find()
      .sort({ createdAt: -1 })
      .limit(5);
    
    res.json({
      statistics: {
        totalOrders,
        pendingOrders,
        totalCustomers,
        totalSuppliers,
        totalProducts,
        totalRevenue: totalRevenue[0]?.total || 0
      },
      recentOrders,
      recentContacts
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
