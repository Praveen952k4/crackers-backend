const express = require("express");
const { auth, requireCustomer } = require("../../middleware/auth");

// Import all customer route modules
const cartRouter = require("./cart");
const ordersRouter = require("./orders");
const dropoffPointsRouter = require("./dropoff-points");
const accountRouter = require("./account");

const router = express.Router();

// Verify customer access for all routes
router.use(auth);
router.use(requireCustomer);

// Mount all sub-routers
router.use("/cart", cartRouter);
router.use("/orders", ordersRouter);
router.use("/dropoff-points", dropoffPointsRouter);
router.use("/account", accountRouter);

module.exports = router;
