const jwt = require("jsonwebtoken");
const { prisma } = require("../lib/prisma");

const auth = async (req, res, next) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({ message: "No auth token" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        role: true,
        isBlacklisted: true,
        name: true,
        email: true,
        phoneNumber: true,
      },
    });

    if (!user || user.isBlacklisted) {
      throw new Error();
    }

    req.user = {
      userId: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
    };
    next();
  } catch (error) {
    res.status(401).json({ message: "Please authenticate" });
  }
};

const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Authentication required" });
    }

    if (!roles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ message: "Access denied. Insufficient permissions." });
    }

    next();
  };
};

const requireAdmin = requireRole(["admin"]);
const requireSupplier = requireRole(["supplier"]);
const requireCustomer = requireRole(["customer"]);
const requireTransporter = requireRole(["transporter"]);
const requireAdminOrSupplier = requireRole(["admin", "supplier"]);

module.exports = {
  auth,
  requireRole,
  requireAdmin,
  requireSupplier,
  requireCustomer,
  requireTransporter,
  requireAdminOrSupplier,
};
