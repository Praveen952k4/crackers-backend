const express = require("express");
const { auth, requireCustomer } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get available dropoff points
router.get("/", auth, requireCustomer, async (req, res) => {
  try {
    const { city, pincode } = req.query;

    const where = {
      isActive: true,
      status: "active",
      ...(city ? { city: { contains: city, mode: "insensitive" } } : {}),
      ...(pincode
        ? { pincode: { contains: pincode, mode: "insensitive" } }
        : {}),
    };

    const dropoffPoints = await prisma.dropoffPoint.findMany({
      where,
      select: {
        id: true,
        name: true,
        address: true,
        landmark: true,
        city: true,
        state: true,
        pincode: true,
        contactNumber: true,
        transporters: {
          where: {
            isActive: true,
          },
          select: {
            transporterId: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    res.json({
      dropoffPoints,
      count: dropoffPoints.length,
      message:
        "Select a dropoff point for your delivery. All orders must be delivered to a dropoff point.",
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get dropoff point details
router.get("/:id", auth, requireCustomer, async (req, res) => {
  try {
    const dropoffPoint = await prisma.dropoffPoint.findUnique({
      where: {
        id: req.params.id,
        isActive: true,
        status: "active",
      },
      select: {
        id: true,
        name: true,
        address: true,
        landmark: true,
        city: true,
        state: true,
        pincode: true,
        contactNumber: true,
        coordinates: true,
        transporters: {
          where: {
            isActive: true,
          },
          select: {
            transporterId: true,
            transporter: {
              select: {
                id: true,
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
    });

    if (!dropoffPoint) {
      return res
        .status(404)
        .json({ message: "Dropoff point not found or not active" });
    }

    res.json(dropoffPoint);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
