const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Token is not valid' });
  }
};

const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
    }
    
    next();
  };
};

const requireAdmin = requireRole(['admin']);
const requireSupplier = requireRole(['supplier']);
const requireCustomer = requireRole(['customer']);
const requireTransporter = requireRole(['transporter']);
const requireAdminOrSupplier = requireRole(['admin', 'supplier']);

module.exports = {
  auth,
  requireRole,
  requireAdmin,
  requireSupplier,
  requireCustomer,
  requireTransporter,
  requireAdminOrSupplier
};
