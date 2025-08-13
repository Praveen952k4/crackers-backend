const express = require('express');
const { auth, requireTransporter } = require('../middleware/auth');
const User = require('../models/User');
const Delivery = require('../models/Delivery');

const router = express.Router();

// ==================== PROFILE MANAGEMENT ====================

// Get transporter profile
router.get('/profile', auth, requireTransporter, async (req, res) => {
  try {
    const transporter = await User.findById(req.user.userId)
      .select('-password')
      .populate('transporterInfo');
    
    if (!transporter) {
      return res.status(404).json({ message: 'Transporter not found' });
    }
    
    res.json(transporter);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update transporter profile
router.put('/profile', auth, requireTransporter, async (req, res) => {
  try {
    const { transporterInfo } = req.body;
    
    const transporter = await User.findByIdAndUpdate(
      req.user.userId,
      { transporterInfo },
      { new: true }
    ).select('-password');
    
    res.json({ message: 'Profile updated successfully', transporter });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== DELIVERY MANAGEMENT ====================

// Get assigned deliveries
router.get('/deliveries', auth, requireTransporter, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    
    const filter = { assignedTransporter: req.user.userId };
    if (status) filter.status = status;
    
    const deliveries = await Delivery.find(filter)
      .populate('order', 'orderId customerDetails')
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

// Get delivery by ID
router.get('/deliveries/:deliveryId', auth, requireTransporter, async (req, res) => {
  try {
    const delivery = await Delivery.findOne({
      _id: req.params.deliveryId,
      assignedTransporter: req.user.userId
    }).populate('order', 'orderId customerDetails');
    
    if (!delivery) {
      return res.status(404).json({ message: 'Delivery not found' });
    }
    
    res.json(delivery);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update delivery status
router.patch('/deliveries/:deliveryId/status', auth, requireTransporter, async (req, res) => {
  try {
    const { status } = req.body;
    
    const delivery = await Delivery.findOneAndUpdate(
      {
        _id: req.params.deliveryId,
        assignedTransporter: req.user.userId
      },
      { 
        status,
        ...(status === 'delivered' && { deliveryDate: new Date() })
      },
      { new: true }
    ).populate('order', 'orderId customerDetails');
    
    if (!delivery) {
      return res.status(404).json({ message: 'Delivery not found' });
    }
    
    res.json({ message: 'Delivery status updated successfully', delivery });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== DASHBOARD STATISTICS ====================

// Get transporter dashboard statistics
router.get('/dashboard', auth, requireTransporter, async (req, res) => {
  try {
    const totalDeliveries = await Delivery.countDocuments({ assignedTransporter: req.user.userId });
    const assignedDeliveries = await Delivery.countDocuments({ 
      assignedTransporter: req.user.userId, 
      status: 'assigned' 
    });
    const inTransitDeliveries = await Delivery.countDocuments({ 
      assignedTransporter: req.user.userId, 
      status: 'in_transit' 
    });
    const completedDeliveries = await Delivery.countDocuments({ 
      assignedTransporter: req.user.userId, 
      status: 'delivered' 
    });
    
    const recentDeliveries = await Delivery.find({ assignedTransporter: req.user.userId })
      .populate('order', 'orderId customerDetails')
      .sort({ createdAt: -1 })
      .limit(5);
    
    const todayDeliveries = await Delivery.countDocuments({
      assignedTransporter: req.user.userId,
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lt: new Date(new Date().setHours(23, 59, 59, 999))
      }
    });
    
    res.json({
      statistics: {
        totalDeliveries,
        assignedDeliveries,
        inTransitDeliveries,
        completedDeliveries,
        todayDeliveries
      },
      recentDeliveries
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
