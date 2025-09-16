const express = require("express");
const { auth, requireCustomer } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");
const pdfGenerator = require("../../utils/pdfGenerator");
const simplePdfGenerator = require("../../utils/simplePdfGenerator");
const { sendOrderConfirmationSms } = require("../../utils/verifynow");

const router = express.Router();

// Get customer orders
router.get("/", auth, requireCustomer, async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });
    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    const orders = await prisma.order.findMany({
      where: {
        customerUserId: req.user.userId,
      },
      select: {
        id: true,
        orderCode: true,
        createdAt: true,
        totalAmount: true,
        status: true,
        paymentStatus: true,
        items: {
          select: {
            id: true,
            quantity: true,
            price: true,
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
        supplierUserId: true,
        dropoffPoint: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get order details
router.get("/:orderId", auth, requireCustomer, async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: {
        id: req.params.orderId,
        customerUserId: req.user.userId,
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
            supplier: true,
          },
        },
        dropoffPoint: true,
      },
    });

    if (!order) return res.status(404).json({ message: "Order not found" });

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Preview invoice HTML (for development/debugging)
router.get(
  "/:orderId/invoice/preview",
  auth,
  requireCustomer,
  async (req, res) => {
    try {
      const order = await prisma.order.findUnique({
        where: {
          id: req.params.orderId,
          customerUserId: req.user.userId,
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
              district: true,
              state: true,
            },
          },
        },
      });

      if (!order) {
        return res.status(404).json({ message: "Order not found" });
      }

      // Generate HTML preview
      const fs = require("fs");
      const path = require("path");
      const templatePath = path.join(
        __dirname,
        "../../utils/templates/invoice-template.html"
      );
      const template = fs.readFileSync(templatePath, "utf-8");

      const templateData = pdfGenerator.formatOrderData(order);
      const html = pdfGenerator.renderTemplate(template, templateData);

      res.setHeader("Content-Type", "text/html");
      res.send(html);
    } catch (error) {
      console.error("Error generating invoice preview:", error);
      res.status(500).json({
        message: "Error generating invoice preview",
        error: error.message,
      });
    }
  }
);

// Download invoice PDF
router.get("/:orderId/invoice", auth, requireCustomer, async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: {
        id: req.params.orderId,
        customerUserId: req.user.userId,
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
            district: true,
            state: true,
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

// Cancel order endpoint
router.patch("/:orderId/cancel", auth, requireCustomer, async (req, res) => {
  try {
    const { orderId } = req.params;

    // First, find the order and check if it belongs to the customer
    const order = await prisma.order.findUnique({
      where: {
        id: orderId,
        customerUserId: req.user.userId,
      },
      select: {
        id: true,
        orderCode: true,
        status: true,
        paymentStatus: true,
        totalAmount: true,
        createdAt: true,
        delivery: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Check if the order can be cancelled
    // Orders can only be cancelled if they are in 'pending' or 'confirmed' status
    // Once packed, dispatched, delivered, or already cancelled, they cannot be cancelled
    if (!["pending", "confirmed"].includes(order.status)) {
      return res.status(400).json({
        message: `Order cannot be cancelled. Current status: ${order.status}`,
        allowedStatuses: ["pending", "confirmed"],
        currentStatus: order.status,
      });
    }

    // Begin transaction to cancel the order
    const result = await prisma.$transaction(async (prisma) => {
      // Update order status to cancelled
      const cancelledOrder = await prisma.order.update({
        where: { id: orderId },
        data: {
          status: "cancelled",
          updatedAt: new Date(),
        },
        include: {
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
          dropoffPoint: {
            select: {
              name: true,
              district: true,
              state: true,
            },
          },
        },
      });

      // If there's an associated delivery, cancel it as well
      if (order.delivery) {
        await prisma.delivery.update({
          where: { id: order.delivery.id },
          data: {
            status: "cancelled",
            updatedAt: new Date(),
          },
        });
      }

      return cancelledOrder;
    });

    res.json({
      message: "Order cancelled successfully",
      order: result,
      cancellationDetails: {
        originalStatus: order.status,
        cancelledAt: new Date(),
        refundEligible: order.paymentStatus === "paid",
      },
    });
  } catch (error) {
    console.error("Error cancelling order:", error);
    res.status(500).json({
      message: "Error cancelling order",
      error: error.message,
    });
  }
});

// Redirect to cart checkout endpoint
router.post("/checkout", auth, requireCustomer, (req, res) => {
  // Redirect to the new cart checkout endpoint
  res.redirect(307, "/api/customer/cart/checkout");
});

// Test SMS confirmation endpoint (for testing without placing order)
router.post("/test-sms", auth, requireCustomer, async (req, res) => {
  try {
    const {
      customerName,
      orderId,
      paymentMode,
      dropoffPoint,
      mobileNumber,
      countryCode = "91",
    } = req.body;

    // Validate required fields
    if (
      !customerName ||
      !orderId ||
      !paymentMode ||
      !dropoffPoint ||
      !mobileNumber
    ) {
      return res.status(400).json({
        message:
          "Missing required fields: customerName, orderId, paymentMode, dropoffPoint, mobileNumber",
      });
    }

    // Validate payment mode
    if (!["COD", "UPI"].includes(paymentMode)) {
      return res.status(400).json({
        message: "Invalid payment mode. Use 'COD' or 'UPI'",
      });
    }

    // Send test SMS
    const smsResult = await sendOrderConfirmationSms({
      customerName,
      orderId,
      paymentMode,
      dropoffPoint,
      mobileNumber,
      countryCode,
    });

    res.json({
      message: "Test SMS sent successfully",
      smsResult,
    });
  } catch (error) {
    console.error("Error sending test SMS:", error);
    res.status(500).json({
      message: "Error sending test SMS",
      error: error.message,
    });
  }
});

module.exports = router;
