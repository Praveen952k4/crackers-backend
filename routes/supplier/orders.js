const express = require("express");
const { auth, requireSupplier } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");
const pdfGenerator = require("../../utils/pdfGenerator");
const simplePdfGenerator = require("../../utils/simplePdfGenerator");

const router = express.Router();

// Get supplier's orders
router.get("/", auth, requireSupplier, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, search } = req.query;
    const supplier = await prisma.supplier.findUnique({
      where: { id: req.user.userId },
    });
    if (!supplier) {
      return res.status(404).json({ message: "Supplier profile not found" });
    }

    const where = {
      supplierUserId: req.user.userId,
      ...(status ? { status } : {}),
      ...(search
        ? { OR: [{ orderCode: { contains: search, mode: "insensitive" } }] }
        : {}),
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
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  image: true,
                  originalMRP: true,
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
          dropoffPoint: true,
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

// Get order by ID
router.get("/:orderId", auth, requireSupplier, async (req, res) => {
  try {
    const order = await prisma.order.findFirst({
      where: {
        id: req.params.orderId,
        supplierUserId: req.user.userId,
      },
      include: {
        customer: {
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
                id: true,
                name: true,
                image: true,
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
        dropoffPoint: true,
        delivery: {
          select: {
            id: true,
            numberOfCartons: true,
            status: true,
            transporterUserId: true,
            assignedDate: true,
            deliveryDate: true,
            dropoffPointId: true,
            dropoffPoint: true,
          },
        },
      },
    });
    if (!order) return res.status(404).json({ message: "Order not found" });
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update order status
router.patch("/:orderId/status", auth, requireSupplier, async (req, res) => {
  try {
    const { status } = req.body;
    const found = await prisma.order.findFirst({
      where: {
        id: req.params.orderId,
        supplierUserId: req.user.userId,
      },
    });
    if (!found) return res.status(404).json({ message: "Order not found" });
    const order = await prisma.order.update({
      where: { id: req.params.orderId },
      data: { status },
    });
    res.json({ message: "Order status updated successfully", order });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Mark order as packed with number of cartons
router.patch("/:orderId/pack", auth, requireSupplier, async (req, res) => {
  try {
    const { numberOfCartons } = req.body;

    if (!numberOfCartons || numberOfCartons <= 0) {
      return res
        .status(400)
        .json({ message: "Please provide a valid number of cartons" });
    }

    // First check if the order exists and belongs to this supplier
    const order = await prisma.order.findFirst({
      where: {
        id: req.params.orderId,
        supplierUserId: req.user.userId,
      },
      include: {
        delivery: true,
      },
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Begin a transaction to update both order and delivery
    const result = await prisma.$transaction(async (prisma) => {
      // Update the order status to packed
      const updatedOrder = await prisma.order.update({
        where: { id: req.params.orderId },
        data: { status: "packed" },
        include: {
          customer: {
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
                  id: true,
                  name: true,
                  image: true,
                },
              },
            },
          },
          dropoffPoint: true,
        },
      });

      let delivery;

      if (order.delivery) {
        // Update the existing delivery with the number of cartons
        delivery = await prisma.delivery.update({
          where: { id: order.delivery.id },
          data: {
            numberOfCartons,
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
              },
            },
            dropoffPoint: true,
          },
        });
      } else {
        // Create a new delivery record if it doesn't exist
        delivery = await prisma.delivery.create({
          data: {
            order: { connect: { id: order.id } },
            numberOfCartons,
            destination: order.deliveryAddress,
            pickupPoint: "Supplier warehouse", // Default value, could be made configurable
            customerName: order.customerName,
            customerContactNumber: order.customerMobile,
            dropoffPoint: order.dropoffPointId
              ? { connect: { id: order.dropoffPointId } }
              : undefined,
            notes: order.notes,
            status: "assigned",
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
              },
            },
            dropoffPoint: true,
          },
        });
      }

      return { order: updatedOrder, delivery };
    });

    res.json({
      message:
        "Order marked as packed successfully with specified number of cartons",
      order: result.order,
      delivery: result.delivery,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Download invoice PDF for supplier's orders
router.get("/:orderId/invoice", auth, requireSupplier, async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: {
        id: req.params.orderId,
        supplierUserId: req.user.userId, // Ensure supplier can only access their own orders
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
              },
            },
            supplier: {
              select: {
                shopName: true,
                shopAddress: true,
                activeYears: true,
                brandsProvided: true,
                rating: true,
              },
            },
          },
        },
        dropoffPoint: {
          select: {
            name: true,
            address: true,
            city: true,
            state: true,
            pincode: true,
            contactNumber: true,
          },
        },
      },
    });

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
