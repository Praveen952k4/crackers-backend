const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get all deliveries
router.get("/deliveries", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const where = status ? { status } : {};
    const [deliveries, total] = await Promise.all([
      prisma.delivery.findMany({
        where,
        include: {
          order: {
            include: {
              customer: true,
            },
          },
          transporter: {
            select: {
              id: true,
              name: true,
              phoneNumber: true,
              transporter: true,
            },
          },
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

// Assign delivery to transporter
router.post("/deliveries", auth, requireAdmin, async (req, res) => {
  try {
    const {
      orderId,
      transporterUserId,
      numberOfCartons,
      destination,
      pickupPoint,
      customerName,
      customerContactNumber,
      dropoffPointId,
    } = req.body;

    // Verify transporter exists and get their info
    const transporterUser = await prisma.user.findFirst({
      where: {
        id: transporterUserId,
        role: "transporter",
      },
      include: {
        transporter: true,
      },
    });

    if (!transporterUser || !transporterUser.transporter) {
      return res.status(404).json({ message: "Transporter not found" });
    }

    // If dropoff point is provided, verify it exists
    if (dropoffPointId) {
      const dropoffPoint = await prisma.dropoffPoint.findUnique({
        where: { id: dropoffPointId },
      });

      if (!dropoffPoint) {
        return res.status(404).json({ message: "Dropoff point not found" });
      }

      // Check if transporter is assigned to this dropoff point
      const isAssigned = await prisma.transporterDropoffPoint.findFirst({
        where: {
          transporterId: transporterUser.transporter.id,
          dropoffPointId: dropoffPointId,
        },
      });

      if (!isAssigned) {
        return res.status(400).json({
          message:
            "This transporter is not assigned to the selected dropoff point",
          suggestion:
            "Either choose a different transporter or a different dropoff point",
        });
      }
    }

    const delivery = await prisma.delivery.create({
      data: {
        order: { connect: { id: orderId } },
        numberOfCartons,
        destination,
        pickupPoint,
        customerName,
        customerContactNumber,
        transporter: { connect: { id: transporterUserId } },
        ...(dropoffPointId && {
          dropoffPoint: { connect: { id: dropoffPointId } },
        }),
      },
      include: {
        order: true,
        transporter: {
          include: {
            transporter: true,
            user: {
              select: {
                name: true,
                phoneNumber: true,
              },
            },
          },
        },
        ...(dropoffPointId && { dropoffPoint: true }),
      },
    });

    res.status(201).json({
      message: "Delivery assigned successfully",
      delivery,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update delivery status
router.patch(
  "/deliveries/:deliveryId/status",
  auth,
  requireAdmin,
  async (req, res) => {
    try {
      const { status } = req.body;
      const delivery = await prisma.delivery.update({
        where: { id: req.params.deliveryId },
        data: { status },
      });
      res.json({ message: "Delivery status updated", delivery });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

module.exports = router;
