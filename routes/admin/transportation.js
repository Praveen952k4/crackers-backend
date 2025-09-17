const express = require("express");
const bcrypt = require("bcryptjs");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get all transport agents for delivery assignment
router.get("/transporters", auth, requireAdmin, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 25,
      isActive = true,
      dropoffPointId,
      sortBy = "name",
      sortOrder = "asc",
    } = req.query;

    // Validate pagination
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit))); // Max 50 items per page

    // Build where clause for filtering
    const where = {
      role: "transporter",
      isBlacklisted: false,
      transporter: {
        isNot: null,
      },
    };

    // Validate sort options
    const validSortFields = ["name", "phoneNumber", "createdAt"];
    const validSortOrders = ["asc", "desc"];

    const orderBy = {
      [validSortFields.includes(sortBy) ? sortBy : "name"]:
        validSortOrders.includes(sortOrder) ? sortOrder : "asc",
    };

    // Get total count for pagination (before dropoffPoint filtering)
    const totalCount = await prisma.user.count({ where });

    // Get transporters with their details and assigned dropoff points
    const transporters = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        phoneNumber: true,
        email: true,
        createdAt: true,
        transporter: {
          select: {
            id: true,
            vehicleName: true,
            vehicleNumber: true,
            driverContactNumber: true,
            cleanerContactNumber: true,
            servingDropoffPoints: {
              where: {
                isActive: isActive === "true" || isActive === true,
              },
              select: {
                id: true,
                isActive: true,
                assignedAt: true,
                dropoffPoint: {
                  select: {
                    id: true,
                    name: true,
                    district: true,
                    state: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy,
      take: limitNum,
      skip: (pageNum - 1) * limitNum,
    });

    // Filter by specific dropoff point if requested
    let filteredTransporters = transporters;
    if (dropoffPointId) {
      filteredTransporters = transporters.filter((transporter) =>
        transporter.transporter?.servingDropoffPoints?.some(
          (point) => point.dropoffPoint.id === dropoffPointId
        )
      );
    }

    // Add computed fields for better frontend handling
    const enrichedTransporters = filteredTransporters.map((transporter) => ({
      ...transporter,
      isAvailable: true, // All active transporters are considered available
      totalDropoffPoints:
        transporter.transporter?.servingDropoffPoints?.length || 0,
      activeDropoffPoints:
        transporter.transporter?.servingDropoffPoints?.filter(
          (point) => point.isActive
        ).length || 0,
    }));

    res.json({
      transporters: enrichedTransporters,
      pagination: {
        totalPages: Math.ceil(totalCount / limitNum),
        currentPage: pageNum,
        totalItems: totalCount,
        itemsPerPage: limitNum,
        hasNextPage: pageNum < Math.ceil(totalCount / limitNum),
        hasPrevPage: pageNum > 1,
      },
      filters: {
        isActive: isActive === "true" || isActive === true,
        dropoffPointId: dropoffPointId || null,
      },
      sorting: {
        sortBy,
        sortOrder,
      },
    });
  } catch (error) {
    console.error("Get transporters error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Register a new transport agent
router.post("/transporters", auth, requireAdmin, async (req, res) => {
  try {
    const {
      name,
      phoneNumber,
      email,
      password,
      vehicleName,
      vehicleNumber,
      driverContactNumber,
      cleanerContactNumber,
      dropoffPointIds = [],
    } = req.body;

    // Validate required fields
    if (
      !name ||
      !phoneNumber ||
      !vehicleName ||
      !vehicleNumber ||
      !driverContactNumber
    ) {
      return res.status(400).json({
        message:
          "name, phoneNumber, vehicleName, vehicleNumber, and driverContactNumber are required",
      });
    }

    // Check if phone number already exists
    const existingUser = await prisma.user.findUnique({
      where: { phoneNumber },
    });

    if (existingUser) {
      return res.status(400).json({
        message: "Phone number already registered",
      });
    }

    // Check if email exists (if provided)
    if (email) {
      const existingEmail = await prisma.user.findUnique({
        where: { email },
      });

      if (existingEmail) {
        return res.status(400).json({
          message: "Email already registered",
        });
      }
    }

    // Check if vehicle number already exists
    const existingVehicle = await prisma.transporter.findUnique({
      where: { vehicleNumber },
    });

    if (existingVehicle) {
      return res.status(400).json({
        message: "Vehicle number already registered",
      });
    }

    // Validate dropoff points if provided
    if (dropoffPointIds.length > 0) {
      const validDropoffPoints = await prisma.dropoffPoint.findMany({
        where: {
          id: { in: dropoffPointIds },
          isActive: true,
        },
      });

      if (validDropoffPoints.length !== dropoffPointIds.length) {
        return res.status(400).json({
          message: "One or more dropoff points are invalid or inactive",
        });
      }
    }

    // Create user and transporter in a transaction
    const result = await prisma.$transaction(async (prisma) => {
      // Hash password if provided
      let hashedPassword = null;
      if (password && password.trim() !== "") {
        hashedPassword = await bcrypt.hash(password.trim(), 10);
      }

      // Create user
      const user = await prisma.user.create({
        data: {
          name,
          phoneNumber,
          email: email || null,
          password: hashedPassword, // Store hashed password or null for admin-created accounts
          role: "transporter",
          isFullyRegistered: true,
        },
      });

      // Create transporter profile
      const transporter = await prisma.transporter.create({
        data: {
          id: user.id,
          vehicleName,
          vehicleNumber,
          driverContactNumber,
          cleanerContactNumber: cleanerContactNumber || null,
        },
      });

      // Assign to dropoff points if provided
      if (dropoffPointIds.length > 0) {
        await prisma.transporterDropoffPoint.createMany({
          data: dropoffPointIds.map((dropoffPointId) => ({
            transporterId: transporter.id,
            dropoffPointId,
            isActive: true,
          })),
        });
      }

      return { user, transporter };
    });

    // Fetch the complete transporter data to return
    const newTransporter = await prisma.user.findUnique({
      where: { id: result.user.id },
      select: {
        id: true,
        name: true,
        phoneNumber: true,
        email: true,
        createdAt: true,
        transporter: {
          select: {
            id: true,
            vehicleName: true,
            vehicleNumber: true,
            driverContactNumber: true,
            cleanerContactNumber: true,
            servingDropoffPoints: {
              select: {
                id: true,
                isActive: true,
                assignedAt: true,
                dropoffPoint: {
                  select: {
                    id: true,
                    name: true,
                    district: true,
                    state: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    res.status(201).json({
      message: "Transport agent registered successfully",
      transporter: newTransporter,
    });
  } catch (error) {
    console.error("Register transporter error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update transport agent
router.post(
  "/transporters/:transporterId",
  auth,
  requireAdmin,
  async (req, res) => {
    try {
      const { transporterId } = req.params;
      const {
        name,
        phoneNumber,
        email,
        password,
        vehicleName,
        vehicleNumber,
        driverContactNumber,
        cleanerContactNumber,
        dropoffPointIds,
        isBlacklisted,
      } = req.body;

      // Check if transporter exists
      const existingTransporter = await prisma.user.findFirst({
        where: {
          id: transporterId,
          role: "transporter",
        },
        include: {
          transporter: true,
        },
      });

      if (!existingTransporter || !existingTransporter.transporter) {
        return res.status(404).json({ message: "Transport agent not found" });
      }

      // Check for phone number conflicts (if changing)
      if (phoneNumber && phoneNumber !== existingTransporter.phoneNumber) {
        const phoneConflict = await prisma.user.findUnique({
          where: { phoneNumber },
        });

        if (phoneConflict) {
          return res.status(400).json({
            message: "Phone number already in use by another user",
          });
        }
      }

      // Check for email conflicts (if changing)
      if (email && email !== existingTransporter.email) {
        const emailConflict = await prisma.user.findUnique({
          where: { email },
        });

        if (emailConflict) {
          return res.status(400).json({
            message: "Email already in use by another user",
          });
        }
      }

      // Check for vehicle number conflicts (if changing)
      if (
        vehicleNumber &&
        vehicleNumber !== existingTransporter.transporter.vehicleNumber
      ) {
        const vehicleConflict = await prisma.transporter.findUnique({
          where: { vehicleNumber },
        });

        if (vehicleConflict) {
          return res.status(400).json({
            message: "Vehicle number already in use by another transporter",
          });
        }
      }

      // Validate dropoff points if provided
      if (dropoffPointIds && Array.isArray(dropoffPointIds)) {
        const validDropoffPoints = await prisma.dropoffPoint.findMany({
          where: {
            id: { in: dropoffPointIds },
          },
        });

        if (validDropoffPoints.length !== dropoffPointIds.length) {
          return res.status(400).json({
            message: "One or more dropoff points are invalid",
          });
        }
      }

      // Update in transaction
      const result = await prisma.$transaction(async (prisma) => {
        // Hash password if provided
        let hashedPassword = null;
        if (password && password.trim() !== "") {
          hashedPassword = await bcrypt.hash(password.trim(), 10);
        }

        // Update user details
        const updatedUser = await prisma.user.update({
          where: { id: transporterId },
          data: {
            ...(name && { name }),
            ...(phoneNumber && { phoneNumber }),
            ...(email !== undefined && { email: email || null }),
            ...(hashedPassword && { password: hashedPassword }),
            ...(isBlacklisted !== undefined && { isBlacklisted }),
          },
        });

        // Update transporter details
        const updatedTransporter = await prisma.transporter.update({
          where: { id: transporterId },
          data: {
            ...(vehicleName && { vehicleName }),
            ...(vehicleNumber && { vehicleNumber }),
            ...(driverContactNumber && { driverContactNumber }),
            ...(cleanerContactNumber !== undefined && {
              cleanerContactNumber: cleanerContactNumber || null,
            }),
          },
        });

        // Update dropoff point assignments if provided
        if (dropoffPointIds && Array.isArray(dropoffPointIds)) {
          // Remove existing assignments
          await prisma.transporterDropoffPoint.deleteMany({
            where: { transporterId },
          });

          // Add new assignments
          if (dropoffPointIds.length > 0) {
            await prisma.transporterDropoffPoint.createMany({
              data: dropoffPointIds.map((dropoffPointId) => ({
                transporterId,
                dropoffPointId,
                isActive: true,
              })),
            });
          }
        }

        return { updatedUser, updatedTransporter };
      });

      // Fetch the complete updated transporter data
      const updatedTransporter = await prisma.user.findUnique({
        where: { id: transporterId },
        select: {
          id: true,
          name: true,
          phoneNumber: true,
          email: true,
          isBlacklisted: true,
          createdAt: true,
          updatedAt: true,
          transporter: {
            select: {
              id: true,
              vehicleName: true,
              vehicleNumber: true,
              driverContactNumber: true,
              cleanerContactNumber: true,
              servingDropoffPoints: {
                select: {
                  id: true,
                  isActive: true,
                  assignedAt: true,
                  dropoffPoint: {
                    select: {
                      id: true,
                      name: true,
                      district: true,
                      state: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      res.json({
        message: "Transport agent updated successfully",
        transporter: updatedTransporter,
      });
    } catch (error) {
      console.error("Update transporter error:", error);
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Transporter Delete
router.delete("/transporters/:transporterId", auth, requireAdmin, async (req, res) => {
  try {
    const transporterId = req.params.transporterId;
    const result = await prisma.$transaction(async (prismaTx) => {
      
      const transporter = await prismaTx.transporter.delete({
        where: { id: transporterId },
      });

      const user = await prismaTx.user.delete({
        where: { id: transporterId },
      });
      return { user, transporter };
    });
    res.json({
      message: "Transporter deleted successfully",
    });
  } catch (error) {
    
    if (error.code === "P2003") {
      return res.status(400).json({
        message: "Cannot delete transporter: related records exist.",
        error: error.message,
      });
    }
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get orders pending delivery assignment
router.get(
  "/orders/pending-assignment",
  auth,
  requireAdmin,
  async (req, res) => {
    try {
      const {
        page = 1,
        limit = 25,
        status,
        customerName,
        orderCode,
        dropoffPointId,
        sortBy = "createdAt",
        sortOrder = "desc",
      } = req.query;

      // Validate pagination
      const pageNum = Math.max(1, parseInt(page));
      const limitNum = Math.min(50, Math.max(1, parseInt(limit))); // Max 50 items per page

      // Build where clause for orders without deliveries that are ready for assignment
      const where = {
        delivery: null, // Orders that don't have a delivery assigned
        status: { not: "cancelled" }, // Exclude cancelled orders
        // Prefer packed orders (ready for delivery assignment)
        status: status ? status : "packed", // Default to showing packed orders first
      };

      // If no specific status filter, show packed orders primarily
      if (!status) {
        where.status = "packed";
      } else {
        const validStatuses = ["pending", "confirmed", "packed", "dispatched"];
        if (validStatuses.includes(status)) {
          where.status = status;
        }
      }

      if (customerName) {
        where.customerName = {
          contains: customerName,
          mode: "insensitive",
        };
      }

      if (orderCode) {
        where.orderCode = {
          contains: orderCode,
          mode: "insensitive",
        };
      }

      if (dropoffPointId) {
        where.dropoffPointId = dropoffPointId;
      }

      // Validate sort options
      const validSortFields = [
        "createdAt",
        "orderCode",
        "customerName",
        "totalAmount",
        "status",
      ];
      const validSortOrders = ["asc", "desc"];

      const orderBy = {
        [validSortFields.includes(sortBy) ? sortBy : "createdAt"]:
          validSortOrders.includes(sortOrder) ? sortOrder : "desc",
      };

      const [orders, total] = await Promise.all([
        prisma.order.findMany({
          where,
          include: {
            customer: {
              select: {
                id: true,
                name: true,
                phoneNumber: true,
                email: true,
              },
            },
            supplier: {
              select: {
                id: true,
                name: true,
                phoneNumber: true,
                supplier: {
                  select: {
                    shopName: true,
                    shopAddress: true,
                    brandsProvided: true,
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
          },
          orderBy,
          take: limitNum,
          skip: (pageNum - 1) * limitNum,
        }),
        prisma.order.count({ where }),
      ]);

      // Add computed fields for better frontend handling
      const enrichedOrders = orders.map((order) => ({
        ...order,
        canAssignDelivery:
          order.status === "packed" && !order.delivery && order.numberOfCartons,
        hasDropoffPoint: !!order.dropoffPointId,
        hasCartonCount: !!order.numberOfCartons,
        isPacked: order.status === "packed",
        isReadyForDelivery:
          order.status === "packed" && order.numberOfCartons && !order.delivery,
        itemCount: order.items.length,
        totalItems: order.items.reduce((sum, item) => sum + item.quantity, 0),
        supplierInfo: {
          name: order.supplier?.name || "Unknown Supplier",
          shopName: order.supplier?.supplier?.shopName || "Unknown Shop",
          shopAddress:
            order.supplier?.supplier?.shopAddress || "Unknown Address",
          brands: order.supplier?.supplier?.brandsProvided || [],
          brandsProvided: order.supplier?.supplier?.brandsProvided || [],
        },
        customerInfo: {
          name: order.customerName,
          phone: order.customerMobile,
          email: order.customerEmail,
          whatsapp: order.customerWhatsapp,
        },
      }));

      res.json({
        orders: enrichedOrders,
        pagination: {
          totalPages: Math.ceil(total / limitNum),
          currentPage: pageNum,
          totalItems: total,
          itemsPerPage: limitNum,
          hasNextPage: pageNum < Math.ceil(total / limitNum),
          hasPrevPage: pageNum > 1,
        },
        filters: {
          status: status || null,
          customerName: customerName || null,
          orderCode: orderCode || null,
          dropoffPointId: dropoffPointId || null,
        },
        sorting: {
          sortBy,
          sortOrder,
        },
        summary: {
          totalPendingOrders: total,
          packedOrders: enrichedOrders.filter((order) => order.isPacked).length,
          readyForDelivery: enrichedOrders.filter(
            (order) => order.isReadyForDelivery
          ).length,
          ordersWithDropoffPoints: enrichedOrders.filter(
            (order) => order.hasDropoffPoint
          ).length,
          ordersWithoutDropoffPoints: enrichedOrders.filter(
            (order) => !order.hasDropoffPoint
          ).length,
          ordersWithCartons: enrichedOrders.filter(
            (order) => order.hasCartonCount
          ).length,
        },
      });
    } catch (error) {
      console.error("Get pending assignment orders error:", error);
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Get all deliveries
router.get("/deliveries", auth, requireAdmin, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      transporterId,
      orderCode,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    // Validate pagination
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit))); // Max 50 items per page

    // Validate status filter
    const validStatuses = ["assigned", "in_transit", "delivered", "cancelled"];

    // Build where clause
    const where = {};

    if (status && validStatuses.includes(status)) {
      where.status = status;
    }

    if (transporterId) {
      where.transporterUserId = transporterId;
    }

    if (orderCode) {
      where.order = {
        orderCode: {
          contains: orderCode,
          mode: "insensitive",
        },
      };
    }

    // Validate sort options
    const validSortFields = [
      "createdAt",
      "deliveryDate",
      "status",
      "numberOfCartons",
    ];
    const validSortOrders = ["asc", "desc"];

    const orderBy = {
      [validSortFields.includes(sortBy) ? sortBy : "createdAt"]:
        validSortOrders.includes(sortOrder) ? sortOrder : "desc",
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
              totalAmount: true,
              paymentMode: true,
              paymentStatus: true,
              status: true,
              dropoffPointId: true,
              createdAt: true,
            },
          },
          transporter: {
            select: {
              id: true,
              name: true,
              phoneNumber: true,
              transporter: {
                select: {
                  vehicleName: true,
                  vehicleNumber: true,
                  driverContactNumber: true,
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
        orderBy,
        take: limitNum,
        skip: (pageNum - 1) * limitNum,
      }),
      prisma.delivery.count({ where }),
    ]);

    // Add computed fields for better frontend handling
    const enrichedDeliveries = deliveries.map((delivery) => ({
      ...delivery,
      isDelivered: delivery.status === "delivered",
      isCancelled: delivery.status === "cancelled",
      isPending: ["assigned", "in_transit"].includes(delivery.status),
      deliveryType: "dropoff_point", // All deliveries now use dropoff points
      hasDropoffPoint: true,
    }));

    res.json({
      deliveries: enrichedDeliveries,
      pagination: {
        totalPages: Math.ceil(total / limitNum),
        currentPage: pageNum,
        totalItems: total,
        itemsPerPage: limitNum,
        hasNextPage: pageNum < Math.ceil(total / limitNum),
        hasPrevPage: pageNum > 1,
      },
      filters: {
        status: status || null,
        transporterId: transporterId || null,
        orderCode: orderCode || null,
      },
      sorting: {
        sortBy,
        sortOrder,
      },
    });
  } catch (error) {
    console.error("Get deliveries error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Assign delivery to transporter
router.post("/deliveries", auth, requireAdmin, async (req, res) => {
  try {
    const { orderId, transporterUserId, notes } = req.body;

    // Validate required fields - numberOfCartons is now taken from order
    if (!orderId || !transporterUserId) {
      return res.status(400).json({
        message: "orderId and transporterUserId are required",
      });
    }

    // Check if order exists
    const existingOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        delivery: true,
        supplier: {
          include: {
            supplier: {
              select: {
                shopName: true,
                shopAddress: true,
                brandsProvided: true,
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
    });

    if (!existingOrder) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Enforce the proper flow: Order must be packed before delivery assignment
    if (existingOrder.status !== "packed") {
      return res.status(400).json({
        message: "Order must be packed by supplier before delivery assignment",
        currentStatus: existingOrder.status,
        suggestion: "Ask the supplier to pack the order first",
      });
    }

    // Order must have carton count set by supplier
    if (!existingOrder.numberOfCartons || existingOrder.numberOfCartons <= 0) {
      return res.status(400).json({
        message: "Order must have carton count set by supplier",
        suggestion: "Ask the supplier to pack the order with carton count",
      });
    }

    // Check if this is a reassignment (delivery already exists)
    const isReassignment = !!existingOrder.delivery;

    // If it's a reassignment, validate that we can reassign
    if (isReassignment) {
      const existingDelivery = existingOrder.delivery;

      // Cannot reassign if delivery is already delivered or cancelled
      if (existingDelivery.status === "delivered") {
        return res.status(400).json({
          message: "Cannot reassign transporter for delivered delivery",
        });
      }

      if (existingDelivery.status === "cancelled") {
        return res.status(400).json({
          message: "Cannot reassign transporter for cancelled delivery",
        });
      }
    }

    // Verify transporter exists and get their info
    const transporterUser = await prisma.user.findFirst({
      where: {
        id: transporterUserId,
        role: "transporter",
        isBlacklisted: false,
      },
      include: {
        transporter: true,
      },
    });

    if (!transporterUser || !transporterUser.transporter) {
      return res
        .status(404)
        .json({ message: "Transporter not found or invalid" });
    }

    // Determine destination and pickup point automatically
    let pickupPoint =
      existingOrder.supplier?.supplier?.shopAddress || "Warehouse"; // Default pickup

    // Order must have a dropoff point assigned
    if (!existingOrder.dropoffPointId || !existingOrder.dropoffPoint) {
      return res.status(400).json({
        message: "Order must have a dropoff point assigned",
        suggestion: "Please assign a dropoff point to this order first.",
      });
    }

    const orderDropoffPoint = existingOrder.dropoffPoint;
    const destination = `${orderDropoffPoint.name}, ${orderDropoffPoint.district}, ${orderDropoffPoint.state}`;
    const dropoffPointId = existingOrder.dropoffPointId;

    // // Verify transporter is assigned to this dropoff point
    // const isAssigned = await prisma.transporterDropoffPoint.findFirst({
    //   where: {
    //     transporterId: transporterUser.transporter.id,
    //     dropoffPointId: dropoffPointId,
    //     isActive: true,
    //   },
    // });

    // if (!isAssigned) {
    //   return res.status(400).json({
    //     message:
    //       "This transporter is not assigned to the selected dropoff point",
    //     suggestion:
    //       "Either choose a different transporter or assign the transporter to this dropoff point first",
    //   });
    // }

    const delivery = isReassignment
      ? await prisma.delivery.update({
          where: { id: existingOrder.delivery.id },
          data: {
            numberOfCartons: existingOrder.numberOfCartons, // Use carton count from order
            transporterUserId: transporterUserId,
            // Reset status to assigned if it was in_transit during reassignment
            ...(existingOrder.delivery.status === "in_transit" && {
              status: "assigned",
            }),
            // Add reassignment note
            notes: existingOrder.delivery.notes
              ? `${
                  existingOrder.delivery.notes
                }\n\n[Transporter reassigned on ${new Date().toLocaleString()}]`
              : notes ||
                `[Transporter reassigned on ${new Date().toLocaleString()}]`,
          },
          include: {
            order: {
              select: {
                id: true,
                orderCode: true,
                customerName: true,
                customerMobile: true,
                customerEmail: true,
                totalAmount: true,
                status: true,
                paymentMode: true,
                paymentStatus: true,
                dropoffPointId: true,
                createdAt: true,
              },
            },
            transporter: {
              select: {
                id: true,
                name: true,
                phoneNumber: true,
                transporter: {
                  select: {
                    vehicleName: true,
                    vehicleNumber: true,
                    driverContactNumber: true,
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
        })
      : await prisma.delivery.create({
          data: {
            order: { connect: { id: orderId } },
            numberOfCartons: existingOrder.numberOfCartons, // Use carton count from order
            destination,
            pickupPoint,
            customerName: existingOrder.customerName,
            customerContactNumber: existingOrder.customerMobile,
            transporter: { connect: { id: transporterUserId } },
            dropoffPoint: { connect: { id: dropoffPointId } },
            notes: notes || null,
          },
          include: {
            order: {
              select: {
                id: true,
                orderCode: true,
                customerName: true,
                customerMobile: true,
                customerEmail: true,
                totalAmount: true,
                status: true,
                paymentMode: true,
                paymentStatus: true,
                dropoffPointId: true,
                createdAt: true,
              },
            },
            transporter: {
              select: {
                id: true,
                name: true,
                phoneNumber: true,
                transporter: {
                  select: {
                    vehicleName: true,
                    vehicleNumber: true,
                    driverContactNumber: true,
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
        });

    res.status(isReassignment ? 200 : 201).json({
      message: isReassignment
        ? "Delivery transporter reassigned successfully"
        : "Delivery assigned successfully",
      delivery,
      ...(isReassignment && {
        reassignmentInfo: {
          previousTransporterId: existingOrder.delivery.transporterUserId,
          newTransporterId: transporterUserId,
          reassignedAt: new Date().toISOString(),
        },
      }),
    });
  } catch (error) {
    console.error("Delivery assignment error:", error);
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
      const { status, notes, paymentMode } = req.body;

      // Validate status
      const validStatuses = [
        "assigned",
        "in_transit",
        "delivered",
        "cancelled",
      ];
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({
          message:
            "Invalid status. Must be one of: assigned, in_transit, delivered, cancelled",
        });
      }

      // Validate payment mode if provided
      const validPaymentModes = ["COD", "UPI"];
      if (paymentMode && !validPaymentModes.includes(paymentMode)) {
        return res.status(400).json({
          message: "Invalid payment mode. Must be COD or UPI",
        });
      }

      // Check if delivery exists
      const existingDelivery = await prisma.delivery.findUnique({
        where: { id: req.params.deliveryId },
        include: {
          order: {
            select: {
              id: true,
              status: true,
              paymentStatus: true,
            },
          },
        },
      });

      if (!existingDelivery) {
        return res.status(404).json({ message: "Delivery not found" });
      }

      // Business logic validations
      if (existingDelivery.status === "delivered" && status !== "delivered") {
        return res.status(400).json({
          message: "Cannot change status of already delivered order",
        });
      }

      if (existingDelivery.status === "cancelled") {
        return res.status(400).json({
          message: "Cannot modify cancelled delivery",
        });
      }

      // Update data object
      const updateData = {
        status,
        notes: notes || existingDelivery.notes,
      };

      // Set delivery date if marking as delivered
      if (status === "delivered") {
        updateData.deliveryDate = new Date();
      } else if (status !== "delivered" && existingDelivery.deliveryDate) {
        // Remove delivery date if changing from delivered to other status
        updateData.deliveryDate = null;
      }

      // Update order payment status if delivery is completed and payment mode is provided
      let orderUpdatePromise = null;
      if (status === "delivered" && paymentMode) {
        orderUpdatePromise = prisma.order.update({
          where: { id: existingDelivery.orderId },
          data: {
            paymentMode: paymentMode,
            paymentStatus: "paid",
          },
        });
      }

      // Execute updates
      const [delivery] = await Promise.all([
        prisma.delivery.update({
          where: { id: req.params.deliveryId },
          data: updateData,
          include: {
            order: {
              select: {
                id: true,
                orderCode: true,
                customerName: true,
                customerMobile: true,
                customerEmail: true,
                totalAmount: true,
                status: true,
                paymentMode: true,
                paymentStatus: true,
                dropoffPointId: true,
                createdAt: true,
              },
            },
            transporter: {
              select: {
                id: true,
                name: true,
                phoneNumber: true,
                transporter: {
                  select: {
                    vehicleName: true,
                    vehicleNumber: true,
                    driverContactNumber: true,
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
        }),
        ...(orderUpdatePromise ? [orderUpdatePromise] : []),
      ]);

      res.json({
        message: `Delivery status updated to ${status}`,
        delivery: {
          ...delivery,
          statusHistory: `Updated from ${existingDelivery.status} to ${status}`,
        },
      });
    } catch (error) {
      console.error("Delivery status update error:", error);
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Get single delivery details
router.get("/deliveries/:deliveryId", auth, requireAdmin, async (req, res) => {
  try {
    const delivery = await prisma.delivery.findUnique({
      where: { id: req.params.deliveryId },
      include: {
        order: {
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
                supplier: {
                  select: {
                    id: true,
                    shopName: true,
                    brandsProvided: true,
                  },
                },
              },
            },
          },
        },
        transporter: {
          select: {
            id: true,
            name: true,
            phoneNumber: true,
            email: true,
            transporter: {
              select: {
                vehicleName: true,
                vehicleNumber: true,
                driverContactNumber: true,
                cleanerContactNumber: true,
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
    });

    if (!delivery) {
      return res.status(404).json({ message: "Delivery not found" });
    }

    res.json({ delivery });
  } catch (error) {
    console.error("Get delivery details error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get delivery statistics for admin dashboard
router.get("/statistics", auth, requireAdmin, async (req, res) => {
  try {
    const [
      totalDeliveries,
      assignedDeliveries,
      inTransitDeliveries,
      deliveredDeliveries,
      cancelledDeliveries,
      todayDeliveries,
      pendingOrders,
    ] = await Promise.all([
      prisma.delivery.count(),
      prisma.delivery.count({ where: { status: "assigned" } }),
      prisma.delivery.count({ where: { status: "in_transit" } }),
      prisma.delivery.count({ where: { status: "delivered" } }),
      prisma.delivery.count({ where: { status: "cancelled" } }),
      prisma.delivery.count({
        where: {
          createdAt: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
            lt: new Date(new Date().setHours(23, 59, 59, 999)),
          },
        },
      }),
      prisma.order.count({
        where: {
          delivery: null,
          status: { not: "cancelled" },
        },
      }),
    ]);

    res.json({
      statistics: {
        totalDeliveries,
        assignedDeliveries,
        inTransitDeliveries,
        deliveredDeliveries,
        cancelledDeliveries,
        todayDeliveries,
        pendingOrders,
        deliveryRate:
          totalDeliveries > 0
            ? ((deliveredDeliveries / totalDeliveries) * 100).toFixed(2)
            : 0,
      },
    });
  } catch (error) {
    console.error("Get delivery statistics error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
