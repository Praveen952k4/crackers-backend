const express = require("express");
const { auth, requireTransporter } = require("../middleware/auth");
const { prisma } = require("../lib/prisma");

const router = express.Router();

// ==================== PROFILE MANAGEMENT ====================

// Get transporter profile
router.get("/profile", auth, requireTransporter, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      include: {
        transporter: true,
      },
    });

    if (!user || !user.transporter) {
      return res.status(404).json({ message: "Transporter profile not found" });
    }

    const profile = {
      id: user.id,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      isFullyRegistered: user.isFullyRegistered,
      vehicleName: user.transporter.vehicleName,
      vehicleNumber: user.transporter.vehicleNumber,
      driverContactNumber: user.transporter.driverContactNumber,
      cleanerContactNumber: user.transporter.cleanerContactNumber,
    };

    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update transporter profile
router.put("/profile", auth, requireTransporter, async (req, res) => {
  try {
    const {
      name,
      vehicleName,
      vehicleNumber,
      driverContactNumber,
      cleanerContactNumber,
    } = req.body;

    const [user, transporter] = await prisma.$transaction([
      // Update user basic info
      prisma.user.update({
        where: { id: req.user.userId },
        data: {
          name,
          isFullyRegistered: true,
        },
      }),
      // Update transporter specific info
      prisma.transporter.update({
        where: { id: req.user.userId },
        data: {
          vehicleName,
          vehicleNumber,
          driverContactNumber,
          cleanerContactNumber,
        },
      }),
    ]);

    res.json({
      message: "Profile updated successfully",
      profile: {
        ...user,
        ...transporter,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// ==================== DELIVERY MANAGEMENT ====================

// Get assigned deliveries
router.get("/deliveries", auth, requireTransporter, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;

    const where = {
      transporterUserId: req.user.userId,
      ...(status ? { status } : {}),
    };
    const [deliveries, total] = await Promise.all([
      prisma.delivery.findMany({
        where,
        include: {
          order: {
            select: {
              id: true,
              orderCode: true,
              customerName: true,
              customerMobile: true,
              customerEmail: true,
              paymentMode: true,
              paymentStatus: true,
              totalAmount: true,
            },
          },
          dropoffPoint: true,
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.delivery.count({ where }),
    ]);

    res.json({
      deliveries,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get delivery by ID
router.get(
  "/deliveries/:deliveryId",
  auth,
  requireTransporter,
  async (req, res) => {
    try {
      const delivery = await prisma.delivery.findFirst({
        where: {
          id: req.params.deliveryId,
          transporterUserId: req.user.userId,
        },
        include: {
          order: {
            select: {
              id: true,
              orderCode: true,
              customerName: true,
              customerMobile: true,
              customerEmail: true,
              paymentMode: true,
              paymentStatus: true,
              totalAmount: true,
              notes: true,
            },
          },
          dropoffPoint: true,
        },
      });

      if (!delivery) {
        return res.status(404).json({ message: "Delivery not found" });
      }

      res.json(delivery);
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Update delivery status
router.patch(
  "/deliveries/:deliveryId/status",
  auth,
  requireTransporter,
  async (req, res) => {
    try {
      const { status, paymentMode } = req.body;

      // Validate status against the enum values
      const validStatuses = ["assigned", "in_transit", "delivered", "cancelled"];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ 
          message: "Invalid status value. Must be one of: assigned, in_transit, delivered, cancelled" 
        });
      }

      // Find the delivery first to get the orderId
      const existingDelivery = await prisma.delivery.findFirst({
        where: { id: req.params.deliveryId },
        select: { orderId: true },
      });

      if (!existingDelivery) {
        return res.status(404).json({ message: "Delivery not found" });
      }

      // If we're marking as delivered and payment mode is provided, update the order's payment mode
      if (
        status === "delivered" &&
        paymentMode &&
        ["COD", "UPI"].includes(paymentMode)
      ) {
        // Update order payment information
        await prisma.order.update({
          where: { id: existingDelivery.orderId },
          data: {
            paymentMode: paymentMode === "COD" ? "COD" : "UPI",
            paymentStatus: "paid",
          },
        });
      }

      // Update the delivery status
      const delivery = await prisma.delivery.update({
        where: { id: req.params.deliveryId },
        data: {
          status,
          deliveryDate: status === "delivered" ? new Date() : undefined,
        },
        include: {
          order: {
            select: {
              id: true,
              orderCode: true,
              customerName: true,
              customerMobile: true,
              customerEmail: true,
              paymentMode: true,
              paymentStatus: true,
              totalAmount: true,
              notes: true,
            },
          },
          dropoffPoint: true,
        },
      });

      if (!delivery) {
        return res.status(404).json({ message: "Delivery not found" });
      }

      res.json({ message: "Delivery status updated successfully", delivery });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// ==================== DASHBOARD STATISTICS ====================

// Get transporter dashboard statistics
router.get("/dashboard", auth, requireTransporter, async (req, res) => {
  try {
    const [
      totalDeliveries,
      assignedDeliveries,
      inTransitDeliveries,
      completedDeliveries,
      cancelledDeliveries,
      recentDeliveries,
      todayDeliveries,
      codDeliveries,
      upiDeliveries,
    ] = await Promise.all([
      prisma.delivery.count({
        where: { transporterUserId: req.user.userId },
      }),
      prisma.delivery.count({
        where: {
          transporterUserId: req.user.userId,
          status: "assigned",
        },
      }),
      prisma.delivery.count({
        where: {
          transporterUserId: req.user.userId,
          status: "in_transit",
        },
      }),
      prisma.delivery.count({
        where: {
          transporterUserId: req.user.userId,
          status: "delivered",
        },
      }),
      prisma.delivery.count({
        where: {
          transporterUserId: req.user.userId,
          status: "cancelled",
        },
      }),
      prisma.delivery.findMany({
        where: { transporterUserId: req.user.userId },
        include: {
          order: {
            select: {
              id: true,
              orderCode: true,
              customerName: true,
              customerMobile: true,
              customerEmail: true,
              paymentMode: true,
              paymentStatus: true,
              totalAmount: true,
              notes: true,
            },
          },
          dropoffPoint: true,
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      (async () => {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date();
        end.setHours(23, 59, 59, 999);
        return prisma.delivery.count({
          where: {
            transporterUserId: req.user.userId,
            createdAt: { gte: start, lt: end },
          },
        });
      })(),
      // Count COD deliveries
      prisma.delivery.count({
        where: {
          transporterUserId: req.user.userId,
          order: {
            paymentMode: "COD",
          },
        },
      }),
      // Count UPI deliveries
      prisma.delivery.count({
        where: {
          transporterUserId: req.user.userId,
          order: {
            paymentMode: "UPI",
          },
        },
      }),
    ]);

    res.json({
      statistics: {
        totalDeliveries,
        assignedDeliveries,
        inTransitDeliveries,
        completedDeliveries,
        cancelledDeliveries,
        todayDeliveries,
        paymentModes: {
          cod: codDeliveries,
          upi: upiDeliveries,
        }
      },
      recentDeliveries,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
