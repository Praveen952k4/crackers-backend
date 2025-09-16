const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get all dropoff points
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const { status, district, search } = req.query;
    const where = {
      ...(district ? { district: { contains: district } } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { district: { contains: search } },
              { state: { contains: search } },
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
      }),
      prisma.dropoffPoint.count({ where }),
    ]);

    res.json({
      dropoffPoints,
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

// Create a new dropoff point (or multiple dropoff points)
router.post("/", auth, requireAdmin, async (req, res) => {
  try {
    const { name, district, state } = req.body;

    // Validate required fields
    if (!name || !district || !state) {
      return res.status(400).json({
        message: "Name, district, and state are required",
      });
    }

    // Check if name is an array (bulk creation) or a single string
    if (Array.isArray(name)) {
      // Bulk creation for multiple dropoff points
      if (name.length === 0) {
        return res.status(400).json({
          message: "At least one name is required for bulk creation",
        });
      }

      // Validate that all names are strings and not empty
      const invalidNames = name.filter(
        (n) => typeof n !== "string" || n.trim() === ""
      );
      if (invalidNames.length > 0) {
        return res.status(400).json({
          message: "All names must be non-empty strings",
        });
      }

      // Create data array for bulk insertion
      const dropoffPointsData = name.map((pointName) => ({
        name: pointName.trim(),
        district,
        state,
      }));

      // Use transaction to ensure all or none are created
      const dropoffPoints = await prisma.$transaction(
        dropoffPointsData.map((data) => prisma.dropoffPoint.create({ data }))
      );

      res.status(201).json({
        message: `${dropoffPoints.length} dropoff points created successfully`,
        dropoffPoints,
        count: dropoffPoints.length,
      });
    } else {
      // Single dropoff point creation
      if (typeof name !== "string" || name.trim() === "") {
        return res.status(400).json({
          message: "Name must be a non-empty string",
        });
      }

      const dropoffPoint = await prisma.dropoffPoint.create({
        data: {
          name: name.trim(),
          district,
          state,
        },
      });

      res.status(201).json({
        message: "Dropoff point created successfully",
        dropoffPoint,
      });
    }
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update a dropoff point
router.put("/:id", auth, requireAdmin, async (req, res) => {
  try {
    const { name, district, state } = req.body;

    const dropoffPoint = await prisma.dropoffPoint.update({
      where: { id: req.params.id },
      data: {
        name,
        district,
        state,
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
