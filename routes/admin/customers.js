const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get all customers with their orders
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;

    const where = {
      role: "customer",
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
              { phoneNumber: { contains: search, mode: "insensitive" } },
              {
                customer: {
                  whatsappNumber: { contains: search, mode: "insensitive" },
                },
              },
            ],
          }
        : {}),
    };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: {
          customer: true,
          ordersPlaced: {
            take: 5,
            orderBy: { createdAt: "desc" },
            include: {
              items: {
                include: {
                  product: {
                    select: {
                      name: true,
                      productCategory: {
                        select: {
                          id: true,
                          name: true,
                        },
                      },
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
      prisma.user.count({ where }),
    ]);

    const customers = users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      whatsappNumber: user.customer?.whatsappNumber,
      isFullyRegistered: user.isFullyRegistered,
      createdAt: user.createdAt,
      orders: user.ordersPlaced,
    }));

    res.json({
      customers,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
