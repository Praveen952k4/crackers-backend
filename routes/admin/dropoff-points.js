const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get all dropoff points
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, city, search } = req.query;
    const where = {
      ...(status ? { status } : {}),
      ...(city ? { city: { contains: city, mode: "insensitive" } } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { address: { contains: search, mode: "insensitive" } },
              { landmark: { contains: search, mode: "insensitive" } },
              { city: { contains: search, mode: "insensitive" } },
              { state: { contains: search, mode: "insensitive" } },
              { pincode: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [dropoffPoints, total] = await Promise.all([
      prisma.dropoffPoint.findMany({
        where,
        include: {
          transporters: {
            include: {
              transporter: {
                include: {
                  user: {
                    select: {
                      name: true,
                      phoneNumber: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.dropoffPoint.count({ where }),
    ]);

    res.json({
      dropoffPoints,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get single dropoff point
router.get("/:id", auth, requireAdmin, async (req, res) => {
  try {
    const dropoffPoint = await prisma.dropoffPoint.findUnique({
      where: { id: req.params.id },
      include: {
        transporters: {
          include: {
            transporter: {
              include: {
                user: {
                  select: {
                    name: true,
                    phoneNumber: true,
                  },
                },
              },
            },
          },
        },
        orders: {
          take: 5,
          orderBy: { createdAt: "desc" },
        },
        deliveries: {
          take: 5,
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!dropoffPoint) {
      return res.status(404).json({ message: "Dropoff point not found" });
    }

    res.json({ dropoffPoint });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Create a new dropoff point
router.post("/", auth, requireAdmin, async (req, res) => {
  try {
    const {
      name,
      address,
      landmark,
      city,
      state,
      pincode,
      contactNumber,
      coordinates,
      status,
    } = req.body;

    const dropoffPoint = await prisma.dropoffPoint.create({
      data: {
        name,
        address,
        landmark,
        city,
        state,
        pincode,
        contactNumber,
        coordinates,
        status: status || "active",
      },
    });

    res.status(201).json({
      message: "Dropoff point created successfully",
      dropoffPoint,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update a dropoff point
router.put("/:id", auth, requireAdmin, async (req, res) => {
  try {
    const {
      name,
      address,
      landmark,
      city,
      state,
      pincode,
      contactNumber,
      coordinates,
      status,
      isActive,
    } = req.body;

    const dropoffPoint = await prisma.dropoffPoint.update({
      where: { id: req.params.id },
      data: {
        name,
        address,
        landmark,
        city,
        state,
        pincode,
        contactNumber,
        coordinates,
        status,
        isActive: typeof isActive === "boolean" ? isActive : undefined,
      },
    });

    res.json({
      message: "Dropoff point updated successfully",
      dropoffPoint,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Delete a dropoff point
router.delete("/:id", auth, requireAdmin, async (req, res) => {
  try {
    // Check if dropoff point is being used in any orders or deliveries
    const [ordersUsingDropoff, deliveriesUsingDropoff] = await Promise.all([
      prisma.order.count({
        where: {
          dropoffPointId: req.params.id,
        },
      }),
      prisma.delivery.count({
        where: {
          dropoffPointId: req.params.id,
        },
      }),
    ]);

    if (ordersUsingDropoff > 0 || deliveriesUsingDropoff > 0) {
      return res.status(400).json({
        message:
          "Cannot delete this dropoff point as it is being used in orders or deliveries",
      });
    }

    // First remove any transporter associations
    await prisma.transporterDropoffPoint.deleteMany({
      where: {
        dropoffPointId: req.params.id,
      },
    });

    // Then delete the dropoff point
    await prisma.dropoffPoint.delete({
      where: { id: req.params.id },
    });

    res.json({ message: "Dropoff point deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Assign transporter to dropoff point
router.post("/:id/assign-transporter", auth, requireAdmin, async (req, res) => {
  try {
    const { transporterId } = req.body;

    // Check if transporter exists
    const transporter = await prisma.transporter.findUnique({
      where: { id: transporterId },
    });

    if (!transporter) {
      return res.status(404).json({ message: "Transporter not found" });
    }

    // Check if dropoff point exists
    const dropoffPoint = await prisma.dropoffPoint.findUnique({
      where: { id: req.params.id },
    });

    if (!dropoffPoint) {
      return res.status(404).json({ message: "Dropoff point not found" });
    }

    // Check if assignment already exists
    const existingAssignment = await prisma.transporterDropoffPoint.findUnique({
      where: {
        transporterId_dropoffPointId: {
          transporterId,
          dropoffPointId: req.params.id,
        },
      },
    });

    if (existingAssignment) {
      return res.status(400).json({
        message: "Transporter is already assigned to this dropoff point",
      });
    }

    // Create the assignment
    const assignment = await prisma.transporterDropoffPoint.create({
      data: {
        transporter: { connect: { id: transporterId } },
        dropoffPoint: { connect: { id: req.params.id } },
      },
      include: {
        transporter: {
          include: {
            user: {
              select: {
                name: true,
                phoneNumber: true,
              },
            },
          },
        },
        dropoffPoint: true,
      },
    });

    res.status(201).json({
      message: "Transporter assigned to dropoff point successfully",
      assignment,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Remove transporter from dropoff point
router.delete(
  "/:id/remove-transporter/:transporterId",
  auth,
  requireAdmin,
  async (req, res) => {
    try {
      // Check if assignment exists
      const existingAssignment = await prisma.transporterDropoffPoint.findFirst(
        {
          where: {
            transporterId: req.params.transporterId,
            dropoffPointId: req.params.id,
          },
        }
      );

      if (!existingAssignment) {
        return res.status(404).json({
          message: "Transporter is not assigned to this dropoff point",
        });
      }

      // Delete the assignment
      await prisma.transporterDropoffPoint.delete({
        where: {
          id: existingAssignment.id,
        },
      });

      res.json({
        message: "Transporter removed from dropoff point successfully",
      });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

module.exports = router;
