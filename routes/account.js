const express = require('express');
const User = require('../models/User');
const { auth, requireCustomer, requireSupplier, requireAdmin, requireTransporter } = require('../middleware/auth');

const router = express.Router();

// Get own account info
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Update own account info
router.put('/me', auth, async (req, res) => {
  try {
    const updates = req.body;
    delete updates.password; // Prevent password update through this route
    delete updates.role; // Prevent role change through this route
    
    const user = await User.findByIdAndUpdate(
      req.user.userId, 
      updates, 
      { new: true }
    ).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ message: 'Profile updated successfully', user });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Customer: Add address
router.post('/me/addresses', auth, requireCustomer, async (req, res) => {
  try {
    const { address } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.userId,
      { $push: { addresses: address } },
      { new: true }
    ).select('-password');
    
    res.json({ message: 'Address added successfully', user });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Customer: Remove address
router.delete('/me/addresses/:idx', auth, requireCustomer, async (req, res) => {
  try {
    const idx = parseInt(req.params.idx);
    const user = await User.findById(req.user.userId);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    if (!user.addresses[idx]) {
      return res.status(404).json({ message: 'Address not found' });
    }
    
    user.addresses.splice(idx, 1);
    await user.save();
    
    res.json({ message: 'Address removed successfully', user });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Supplier: Update supplier info
router.put('/me/supplier-info', auth, requireSupplier, async (req, res) => {
  try {
    const { supplierInfo } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.userId,
      { supplierInfo },
      { new: true }
    ).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ message: 'Supplier info updated successfully', user });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Transporter: Update transporter info
router.put('/me/transporter-info', auth, requireTransporter, async (req, res) => {
  try {
    const { transporterInfo } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.userId,
      { transporterInfo },
      { new: true }
    ).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ message: 'Transporter info updated successfully', user });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Admin: Blacklist user
router.put('/blacklist/:id', auth, requireAdmin, async (req, res) => {
  try {
    const { isBlacklisted } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isBlacklisted },
      { new: true }
    ).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ 
      message: `User ${isBlacklisted ? 'blacklisted' : 'unblacklisted'} successfully`, 
      user 
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Admin: Get all users
router.get('/users', auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, role, search } = req.query;
    
    const filter = {};
    if (role) filter.role = role;
    if (search) {
      filter.$or = [
        { username: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { 'accountInfo.name': { $regex: search, $options: 'i' } }
      ];
    }
    
    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await User.countDocuments(filter);
    
    res.json({
      users,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;
