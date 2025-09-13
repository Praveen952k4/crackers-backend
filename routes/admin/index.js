const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");

// Import all admin route modules
const ordersRouter = require("./orders");
const suppliersRouter = require("./suppliers");
const productsRouter = require("./products");
const couponsRouter = require("./coupons");
const contactsRouter = require("./contacts");
const customersRouter = require("./customers");
const transportationRouter = require("./transportation");
const dropoffPointsRouter = require("./dropoff-points");
const dashboardRouter = require("./dashboard");
const noticesRouter = require("./notices");
const settingsRouter = require("./settings");

const router = express.Router();

// Verify admin access for all routes
router.use(auth);
router.use(requireAdmin);

// Mount all sub-routers
router.use("/orders", ordersRouter);
router.use("/suppliers", suppliersRouter);
router.use("/products", productsRouter);
router.use("/coupons", couponsRouter);
router.use("/contacts", contactsRouter);
router.use("/customers", customersRouter);
router.use("/transportation", transportationRouter);
router.use("/dropoff-points", dropoffPointsRouter);
router.use("/dashboard", dashboardRouter);
router.use("/notices", noticesRouter);
router.use("/settings", settingsRouter);

module.exports = router;
