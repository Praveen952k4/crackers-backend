const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");
const pdfGenerator = require("../../utils/pdfGenerator");
const simplePdfGenerator = require("../../utils/simplePdfGenerator");

const router = express.Router();

// Get all orders with filters
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 25, status, supplier, orderId } = req.query;
    const where = {
      ...(status ? { status } : {}),
      ...(supplier ? { supplierId: supplier } : {}),
      ...(orderId ? { orderCode: { contains: orderId } } : {}),
    };
    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          customer: {
            // this is already User
            select: {
              id: true,
              name: true,
              email: true,
              phoneNumber: true,
            },
          },
          supplier: {
            // this is also User
            select: {
              id: true,
              name: true,
              email: true,
              phoneNumber: true,
            },
          },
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
                  originalMRP: true,
                  sellingPrice: true,
                },
              },
            },
          },
          delivery: true,
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.order.count({ where }),
    ]);

    res.json({
      orders,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Cancelled Orders
router.get("/cancelled", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 25, orderCode } = req.query;
    const where = {
      status: "cancelled",
      ...(orderCode ? { orderCode: { contains: orderCode } } : {}),
    };
    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
              phoneNumber: true,
            },
          },
          supplier: {
            select: {
              id: true,
              name: true,
              email: true,
              phoneNumber: true,
            },
          },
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
                  originalMRP: true,
                  sellingPrice: true,
                },
              },
            },
          },
          delivery: true,
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.order.count({ where }),
    ]);

    res.json({
      orders,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update order status
router.patch("/:orderId/status", auth, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const order = await prisma.order.update({
      where: { id: req.params.orderId },
      data: { status },
    });
    res.json({ message: "Order status updated", order });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Download invoice PDF for any order (admin access)
router.get("/:orderId/invoice", auth, requireAdmin, async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: {
        id: req.params.orderId,
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                description: true,
                image: true,
                productCategory: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
                originalMRP: true,
                sellingPrice: true,
              },
            },
            supplier: {
              select: {
                id: true,
                shopName: true,
                shopAddress: true,
                activeYears: true,
                brandsProvided: true,
                rating: true,
                user: {
                  select: {
                    name: true,
                    email: true,
                    phoneNumber: true,
                  },
                },
              },
            },
          },
        },
        dropoffPoint: {
          select: {
            name: true,
            district: true,
            state: true,
          },
        },
        customer: {
          select: {
            name: true,
            email: true,
            phoneNumber: true,
          },
        },
        supplier: {
          select: {
            name: true,
            email: true,
            phoneNumber: true,
          },
        },
      },
    });
    console.log(order);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Generate PDF (try advanced generator first, fallback to simple)
    let pdfBuffer;
    try {
      pdfBuffer = await simplePdfGenerator.generateInvoicePDF(order);
    } catch (error) {
      console.warn(
        "Advanced PDF generator failed, using simple generator:",
        error.message
      );
      pdfBuffer = await simplePdfGenerator.generateInvoicePDF(order);
    }

    // Set response headers for PDF download
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="invoice-${order.orderCode}.pdf"`
    );
    res.setHeader("Content-Length", pdfBuffer.length);

    // Send PDF buffer
    res.send(pdfBuffer);
  } catch (error) {
    console.error("Error generating invoice:", error);
    res
      .status(500)
      .json({ message: "Error generating invoice", error: error.message });
  }
});

module.exports = router;
