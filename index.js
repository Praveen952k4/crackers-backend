require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { prisma } = require("./lib/prisma");

// Import routes
const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");

const accountRoutes = require("./routes/account");
// Import supplier routes from the index file
const supplierRoutes = require("./routes/supplier");
const transporterRoutes = require("./routes/transporter");
const contactRoutes = require("./routes/contact");
const adminRoutes = require("./routes/admin");
const customerRoutes = require("./routes/customer");
const noticesRoutes = require("./routes/notices");

const app = express();

// Security middleware
app.use(helmet());
app.use(helmet.crossOriginResourcePolicy({ policy: "cross-origin" }));

// Rate limiting
// const limiter = rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max: 100, // limit each IP to 100 requests per windowMs
//   message: "Too many requests from this IP, please try again later.",
// });
// app.use(limiter);

// CORS configuration
app.use(
  cors({
    origin:
      process.env.NODE_ENV === "production"
        ? [
            "https://your-frontend-domain.vercel.app",
            "https://your-frontend-domain.com",
          ]
        : [
            "http://localhost:5000",
            "http://localhost:3000",
            "http://localhost:3001",
            "http://localhost:5173",
            "http://localhost:8080",
            "http://localhost:8081",
          ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Body parsing middleware
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Serve static files (uploaded images) - use absolute path to ensure it works
const path = require("path");
// Use environment variable for uploads directory, fallback to GoDaddy public_html
const uploadsDir = process.env.UPLOADS_DIR || path.join(__dirname, "uploads");
app.use("/uploads", express.static(uploadsDir));

// PostgreSQL connection (Prisma) health check
(async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log("PostgreSQL connected");
  } catch (error) {
    console.error("PostgreSQL connection error:", error);
    process.exit(1);
  }
})();

// Use routes
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/account", accountRoutes);
app.use("/api/admin", adminRoutes);
// Mount supplier routes using the index file
app.use("/api/supplier", supplierRoutes);
app.use("/api/transporter", transporterRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api/notices", noticesRoutes);
// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    message: "Crackers E-commerce API is running",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
  });
});

// Root endpoint with API information
app.get("/", (req, res) => {
  res.json({
    message: "Crackers E-commerce Backend API",
    version: "1.0.0",
    status: "running",
    environment: process.env.NODE_ENV || "development",
    endpoints: {
      auth: "/api/auth",
      products: "/api/products",
      customer: {
        main: "/api/customer",
        cart: "/api/customer/cart",
        orders: "/api/customer/orders",
        dropoffPoints: "/api/customer/dropoff-points",
        account: "/api/customer/account",
      },
      admin: "/api/admin",
      supplier: {
        profile: "/api/supplier/profile",
        products: "/api/supplier/products",
        orders: "/api/supplier/orders",
        dashboard: "/api/supplier/dashboard",
      },
      transporter: "/api/transporter",
      contact: "/api/contact",
      account: "/api/account",
      health: "/health",
    },
    documentation: "Check the README.md file for detailed API documentation",
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    message: "Something went wrong!",
    error:
      process.env.NODE_ENV === "development"
        ? err.message
        : "Internal server error",
  });
});

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({
    message: "Endpoint not found",
    availableEndpoints: [
      "/api/auth",
      "/api/products",
      "/api/customer/cart",
      "/api/customer",
      "/api/customer/orders",
      "/api/customer/dropoff-points",
      "/api/customer/account",
      "/api/admin",
      "/api/supplier",
      "/api/transporter",
      "/api/contact",
      "/api/account",
      "/health",
    ],
  });
});

// Import multer error handler
const { handleMulterError } = require("./utils/imageUpload");

// Error handling middleware (must be after all routes)
app.use(handleMulterError);

// Global error handler
app.use((error, req, res, next) => {
  console.error("Global error handler:", error);
  res.status(500).json({
    error: "Internal server error",
    message:
      process.env.NODE_ENV === "development"
        ? error.message
        : "Something went wrong",
  });
});

// Port configuration for Vercel
const PORT = process.env.PORT || 5000;

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(
    `API Documentation: ${
      process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : `http://localhost:${PORT}`
    }`
  );
});

// Handle graceful shutdown
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully");
  await prisma.$disconnect();
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("SIGINT received, shutting down gracefully");
  await prisma.$disconnect();
  process.exit(0);
});

module.exports = app;
