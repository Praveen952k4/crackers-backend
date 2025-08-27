const express = require("express");
const profileRoutes = require("./profile");
const productRoutes = require("./products");
const orderRoutes = require("./orders");
const dashboardRoutes = require("./dashboard");

const router = express.Router();

// Mount all supplier routes
router.use("/profile", profileRoutes);
router.use("/products", productRoutes);
router.use("/orders", orderRoutes);
router.use("/dashboard", dashboardRoutes);

module.exports = router;
