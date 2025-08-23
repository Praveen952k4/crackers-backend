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
        where: { userId: req.user.userId },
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
      assignedTransporterUserId: req.user.userId,
      ...(status ? { status } : {}),
    };
    const [deliveries, total] = await Promise.all([
      prisma.delivery.findMany({
        where,
        include: {
          order: { select: { orderCode: true, customerDetails: true } },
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
          assignedTransporterUserId: req.user.userId,
        },
        include: {
          order: { select: { orderCode: true, customerDetails: true } },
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
      const { status } = req.body;

      const delivery = await prisma.delivery.update({
        where: { id: req.params.deliveryId },
        data: {
          status,
          deliveryDate: status === "delivered" ? new Date() : undefined,
        },
        include: {
          order: { select: { orderCode: true, customerDetails: true } },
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
      recentDeliveries,
      todayDeliveries,
    ] = await Promise.all([
      prisma.delivery.count({
        where: { assignedTransporterUserId: req.user.userId },
      }),
      prisma.delivery.count({
        where: {
          assignedTransporterUserId: req.user.userId,
          status: "assigned",
        },
      }),
      prisma.delivery.count({
        where: {
          assignedTransporterUserId: req.user.userId,
          status: "in_transit",
        },
      }),
      prisma.delivery.count({
        where: {
          assignedTransporterUserId: req.user.userId,
          status: "delivered",
        },
      }),
      prisma.delivery.findMany({
        where: { assignedTransporterUserId: req.user.userId },
        include: {
          order: { select: { orderCode: true, customerDetails: true } },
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
            assignedTransporterUserId: req.user.userId,
            createdAt: { gte: start, lt: end },
          },
        });
      })(),
    ]);

    res.json({
      statistics: {
        totalDeliveries,
        assignedDeliveries,
        inTransitDeliveries,
        completedDeliveries,
        todayDeliveries,
      },
      recentDeliveries,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
