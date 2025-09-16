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

    // Validate required fields
    if (!name || !vehicleName || !vehicleNumber || !driverContactNumber) {
      return res.status(400).json({
        message:
          "Name, vehicle name, vehicle number, and driver contact number are required",
      });
    }

    // Check if vehicle number is already taken by another transporter
    const existingVehicle = await prisma.transporter.findFirst({
      where: {
        vehicleNumber,
        id: { not: req.user.userId },
      },
    });

    if (existingVehicle) {
      return res.status(400).json({
        message: "Vehicle number already exists",
      });
    }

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
    if (error.code === "P2002") {
      return res.status(400).json({
        message: "Vehicle number already exists",
      });
    }
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// ==================== DELIVERY MANAGEMENT ====================

// Get assigned deliveries
router.get("/deliveries", auth, requireTransporter, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      orderCode,
      paymentStatus,
      paymentMode,
    } = req.query;

    // Validate page and limit
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit))); // Max 50 items per page

    // Build order filters
    const orderFilters = {};

    // Filter by order code (partial match)
    if (orderCode) {
      orderFilters.orderCode = {
        contains: orderCode,
      };
    }

    // Filter by payment status
    if (
      paymentStatus &&
      ["pending", "paid", "failed"].includes(paymentStatus)
    ) {
      orderFilters.paymentStatus = paymentStatus;
    }

    // Filter by payment mode
    if (paymentMode && ["COD", "UPI"].includes(paymentMode)) {
      orderFilters.paymentMode = paymentMode;
    }

    const where = {
      transporterUserId: req.user.userId,
      ...(status &&
      ["assigned", "in_transit", "delivered", "cancelled"].includes(status)
        ? { status }
        : {}),
      // Add order filters if any exist
      ...(Object.keys(orderFilters).length > 0 ? { order: orderFilters } : {}),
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
              createdAt: true,
              supplier: {
                select: {
                  email: true,
                  name: true,
                  phoneNumber: true,
                },
              },
            },
          },
          dropoffPoint: {
            select: {
              id: true,
              name: true,
              district: true,
              state: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: limitNum,
        skip: (pageNum - 1) * limitNum,
      }),
      prisma.delivery.count({ where }),
    ]);

    res.json({
      deliveries,
      totalPages: Math.ceil(total / limitNum),
      currentPage: pageNum,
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
              createdAt: true,
            },
          },
          dropoffPoint: {
            select: {
              id: true,
              name: true,
              district: true,
              state: true,
            },
          },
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
      const { status, paymentMode, notes } = req.body;

      // Validate status against the enum values
      const validStatuses = [
        "assigned",
        "in_transit",
        "delivered",
        "cancelled",
      ];
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({
          message:
            "Invalid status value. Must be one of: assigned, in_transit, delivered, cancelled",
        });
      }

      // Validate payment mode if provided
      const validPaymentModes = ["COD", "UPI"];
      if (paymentMode && !validPaymentModes.includes(paymentMode)) {
        return res.status(400).json({
          message: "Invalid payment mode. Must be COD or UPI",
        });
      }

      // Find the delivery first to get the orderId
      const existingDelivery = await prisma.delivery.findFirst({
        where: {
          id: req.params.deliveryId,
          transporterUserId: req.user.userId, // Ensure transporter owns this delivery
        },
        select: { orderId: true, status: true },
      });

      if (!existingDelivery) {
        return res
          .status(404)
          .json({ message: "Delivery not found or not assigned to you" });
      }

      // Prevent updating already delivered orders
      if (existingDelivery.status === "delivered" && status !== "delivered") {
        return res.status(400).json({
          message: "Cannot change status of already delivered order",
        });
      }

      // Update order payment information if marking as delivered with payment mode
      if (status === "delivered" && paymentMode) {
        await prisma.order.update({
          where: { id: existingDelivery.orderId },
          data: {
            status: "delivered",
            paymentMode: paymentMode,
            paymentStatus: "paid",
          },
        });
      }

      // Update the delivery status
      const delivery = await prisma.delivery.update({
        where: {
          id: req.params.deliveryId,
        },
        data: {
          status,
          deliveryDate: status === "delivered" ? new Date() : undefined,
          notes: notes || undefined,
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
              createdAt: true,
            },
          },
          dropoffPoint: {
            select: {
              id: true,
              name: true,
              district: true,
              state: true,
            },
          },
        },
      });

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
              createdAt: true,
            },
          },
          dropoffPoint: {
            select: {
              id: true,
              name: true,
              district: true,
              state: true,
            },
          },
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
        },
      },
      recentDeliveries,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
