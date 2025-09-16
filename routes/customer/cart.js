const express = require("express");
const { auth, requireCustomer } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");
const { sendOrderConfirmationSms } = require("../../utils/verifynow");
const { getDeliveryCharge } = require("../../utils/orderUtils");
const { getMinimumCartValue } = require("../../utils/adminSettings");

const router = express.Router();

// Helper function to get or create a cart for a customer
async function getOrCreateCart(customerId) {
  let cart = await prisma.cart.findFirst({
    where: { customerId: customerId },
    include: { items: true },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: {
        customerId,
        subtotal: 0,
        totalAmount: 0,
      },
      include: { items: true },
    });
  }

  return cart;
}

// Add item to cart
router.post("/add", auth, requireCustomer, async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;
    if (!productId || quantity <= 0) {
      return res.status(400).json({ message: "Invalid productId or quantity" });
    }

    // Get customer profile
    if (!req.user || !req.user.userId) {
      return res.status(400).json({ message: "User ID not found in request" });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });
    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    // Validate product exists
    const product = await prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) return res.status(400).json({ message: "Product not found" });

    // Get or create cart
    const cart = await getOrCreateCart(customer.id);

    // Check if product already exists in cart
    const existingItem = cart.items.find(
      (item) => item.productId === productId
    );

    if (existingItem) {
      // Update existing cart item
      await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity },
      });
    } else {
      // Add new cart item
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId,
          quantity,
        },
      });
    }

    // Reset any supplier selection and price calculations when cart changes
    if (cart.selectedSupplierId) {
      await prisma.cart.update({
        where: { id: cart.id },
        data: {
          selectedSupplierId: null,
          subtotal: null,
          totalAmount: null,
          discount: null,
          // Keep the coupon code and dropoff point
        },
      });
    }

    res.json({ message: "Item added to cart" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Remove item from cart
router.delete(
  "/remove/:cartItemId",
  auth,
  requireCustomer,
  async (req, res) => {
    try {
      const { cartItemId } = req.params;
      console.log(cartItemId);

      // Get customer profile
      if (!req.user || !req.user.userId) {
        return res
          .status(400)
          .json({ message: "User ID not found in request" });
      }

      const customer = await prisma.customer.findUnique({
        where: { id: req.user.userId },
      });

      if (!customer)
        return res.status(404).json({ message: "Customer profile not found" });

      // Get cart
      const cart = await prisma.cart.findUnique({
        where: { customerId: customer.id },
        include: { items: true },
      });

      if (!cart) return res.status(404).json({ message: "Cart not found" });

      // Find cart item
      const cartItem = await prisma.cartItem.findFirst({
        where: {
          productId: cartItemId,
          cartId: cart.id,
        },
      });

      if (!cartItem)
        return res.status(404).json({ message: "Cart item not found" });

      // Delete cart item
      await prisma.cartItem.delete({
        where: { id: cartItem.id },
      });

      // Reset any supplier selection and price calculations when cart changes
      if (cart.selectedSupplierId) {
        await prisma.cart.update({
          where: { id: cart.id },
          data: {
            selectedSupplierId: null,
            subtotal: null,
            totalAmount: null,
            discount: null,
            // Keep the coupon code and dropoff point
          },
        });
      }

      res.json({ message: "Item removed from cart" });
    } catch (error) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
);

// Get cart with items
router.get("/", auth, requireCustomer, async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return res.status(400).json({ message: "User ID not found in request" });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });
    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    // Get or create cart with items
    let cart = await prisma.cart.findFirst({
      where: { customerId: customer.id },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                description: true,
                productCategory: {
                  select: {
                    id: true,
                    name: true,
                    image: true,
                  },
                },
                image: true,
                originalMRP: true,
                sellingPrice: true,
                isActive: true,
                youtubeUrl: true,
                stock: true,
                supplierPrices: {
                  select: {
                    price: true,
                    isAvailable: true,
                    supplier: {
                      select: {
                        id: true,
                        shopName: true,
                        activeYears: true,
                        brandsProvided: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        selectedSupplier: {
          select: {
            id: true,
            name: true,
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
        dropoffPoint: true,
      },
    });

    if (!cart) {
      // Create a new cart if none exists
      cart = await prisma.cart.create({
        data: {
          customerId: customer.id,
          subtotal: 0,
          totalAmount: 0,
        },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  description: true,
                  productCategory: {
                    select: {
                      id: true,
                      name: true,
                      image: true,
                    },
                  },
                  image: true,
                  originalMRP: true,
                  sellingPrice: true,
                  isActive: true,
                  youtubeUrl: true,
                  stock: true,
                  supplierPrices: {
                    select: {
                      price: true,
                      isAvailable: true,
                      supplier: {
                        select: {
                          id: true,
                          shopName: true,
                          activeYears: true,
                          brandsProvided: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          selectedSupplier: {
            select: {
              id: true,
              name: true,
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
          dropoffPoint: true,
        },
      });
    }
    res.json({ cart });
  } catch (error) {
    console.error("Error fetching cart:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Select supplier for cart
router.post("/select-supplier", auth, requireCustomer, async (req, res) => {
  try {
    const { supplierId } = req.body;

    if (!supplierId) {
      return res.status(400).json({ message: "Supplier ID is required" });
    }

    // Get customer profile
    if (!req.user || !req.user.userId) {
      return res.status(400).json({ message: "User ID not found in request" });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });

    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    // Check if supplier exists
    const supplier = await prisma.user.findFirst({
      where: {
        id: supplierId,
        role: "supplier",
      },
      include: {
        supplier: true,
      },
    });

    if (!supplier)
      return res.status(404).json({ message: "Supplier not found" });

    // Get cart with items
    const cart = await prisma.cart.findFirst({
      where: { customerId: customer.id },
      include: { items: true },
    });

    if (!cart || cart.items.length === 0)
      return res.status(400).json({ message: "Cart is empty" });

    // Get all products in cart
    const productIds = cart.items.map((item) => item.productId);

    // Get supplier prices for these products
    const supplierPrices = await prisma.supplierPrice.findMany({
      where: {
        supplierId: supplier.supplier.id,
        productId: { in: productIds },
        isAvailable: true,
      },
    });

    // Check if supplier can provide all products
    if (supplierPrices.length !== productIds.length) {
      return res.status(400).json({
        message: "Selected supplier cannot provide all products in your cart",
      });
    }

    // Calculate subtotal
    let subtotal = 0;
    const priceMap = {};

    supplierPrices.forEach((sp) => {
      priceMap[sp.productId] = sp.price;
    });

    // Update cart items with prices
    for (const item of cart.items) {
      const price = priceMap[item.productId];
      subtotal += price * item.quantity;

      // Update cart item with price
      await prisma.cartItem.update({
        where: { id: item.id },
        data: { price },
      });
    }

    // Calculate total (apply coupon discount if available and add delivery charge)
    let discount = 0;
    let totalAmount = subtotal;

    if (cart.couponCode) {
      // Re-validate and recalculate coupon discount with new subtotal
      const now = new Date();
      const coupon = await prisma.coupon.findFirst({
        where: {
          code: cart.couponCode,
          isActive: true,
          startDate: { lte: now },
          endDate: { gte: now },
        },
      });

      if (
        coupon &&
        coupon.usageLimit !== -1 &&
        coupon.usedCount >= coupon.usageLimit
      ) {
        // Coupon usage limit exceeded, remove it
        await prisma.cart.update({
          where: { id: cart.id },
          data: {
            couponCode: null,
            discount: 0,
          },
        });
        discount = 0;
        totalAmount = subtotal;
      } else if (coupon && subtotal >= coupon.minOrderAmount) {
        if (coupon.discountType === "fixed") {
          discount = coupon.discountValue;
        } else if (coupon.discountType === "percentage") {
          discount = (subtotal * coupon.discountValue) / 100;

          // Apply max discount if specified
          if (coupon.maxDiscount && discount > coupon.maxDiscount) {
            discount = coupon.maxDiscount;
          }
        }

        // Ensure discount doesn't exceed subtotal
        if (discount > subtotal) {
          discount = subtotal;
        }

        totalAmount = subtotal - discount;
      } else {
        // Coupon is no longer valid or minimum order not met, remove it
        await prisma.cart.update({
          where: { id: cart.id },
          data: {
            couponCode: null,
            discount: 0,
          },
        });
        discount = 0;
        totalAmount = subtotal;
      }
    }

    // Add delivery charge to total amount
    const deliveryCharge = await getDeliveryCharge();
    totalAmount += deliveryCharge;

    // Update cart with supplier selection and totals
    const updatedCart = await prisma.cart.update({
      where: { id: cart.id },
      data: {
        selectedSupplierId: supplierId,
        subtotal,
        discount,
        totalAmount,
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        selectedSupplier: {
          include: {
            supplier: true,
          },
        },
        dropoffPoint: true,
      },
    });

    res.json({
      message: "Supplier selected successfully",
      cart: updatedCart,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Set dropoff point
router.post("/set-dropoff", auth, requireCustomer, async (req, res) => {
  try {
    const { dropoffPointId } = req.body;

    if (!dropoffPointId) {
      return res.status(400).json({ message: "Dropoff point ID is required" });
    }

    // Get customer profile
    if (!req.user || !req.user.userId) {
      return res.status(400).json({ message: "User ID not found in request" });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });

    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    // Check if dropoff point exists
    const dropoffPoint = await prisma.dropoffPoint.findUnique({
      where: { id: dropoffPointId },
    });

    if (!dropoffPoint)
      return res.status(404).json({ message: "Dropoff point not found" });

    // Get or create cart
    const cart = await getOrCreateCart(customer.id);

    // Update cart with dropoff point
    const updatedCart = await prisma.cart.update({
      where: { id: cart.id },
      data: {
        dropoffPointId,
      },
      include: {
        dropoffPoint: true,
      },
    });

    res.json({
      message: "Dropoff point set successfully",
      dropoffPoint: updatedCart.dropoffPoint,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Apply coupon
router.post("/apply-coupon", auth, requireCustomer, async (req, res) => {
  try {
    const { couponCode } = req.body;

    if (!couponCode) {
      return res.status(400).json({ message: "Coupon code is required" });
    }

    // Get customer profile
    if (!req.user || !req.user.userId) {
      return res.status(400).json({ message: "User ID not found in request" });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });

    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    // Validate coupon
    const now = new Date();
    const coupon = await prisma.coupon.findFirst({
      where: {
        code: couponCode,
        isActive: true,
        startDate: { lte: now },
        endDate: { gte: now },
        // OR: [
        //   { usageLimit: -1 },
        //   { usageLimit: { gt: prisma.coupon.fields.usedCount } },
        // ],
      },
    });

    // if (!coupon)
    //   return res.status(400).json({ message: "Invalid or expired coupon" });

    if (
      !coupon ||
      (coupon.usageLimit !== -1 && coupon.usedCount >= coupon.usageLimit)
    ) {
      return res.status(400).json({ message: "Invalid or expired coupon" });
    }

    // Get cart
    const cart = await prisma.cart.findFirst({
      where: { customerId: customer.id },
      include: { items: true },
    });

    if (!cart || !cart.items.length)
      return res.status(400).json({ message: "Cart is empty" });

    // Check if a coupon is already applied
    if (cart.couponCode) {
      if (cart.couponCode === couponCode) {
        return res
          .status(400)
          .json({ message: "This coupon is already applied" });
      } else {
        return res.status(400).json({
          message: "Please remove the current coupon before applying a new one",
        });
      }
    }

    // Check if supplier is selected
    if (!cart.selectedSupplierId || !cart.subtotal)
      return res
        .status(400)
        .json({ message: "Please select a supplier first" });

    // Check minimum order amount
    if (cart.subtotal < coupon.minOrderAmount)
      return res.status(400).json({
        message: `Minimum order amount of ${coupon.minOrderAmount} required for this coupon`,
      });

    // Calculate discount
    let discount = 0;
    if (coupon.discountType === "fixed") {
      discount = Math.min(coupon.discountValue, cart.subtotal);
    } else if (coupon.discountType === "percentage") {
      discount = (cart.subtotal * coupon.discountValue) / 100;

      // Apply max discount if specified
      if (coupon.maxDiscount && discount > coupon.maxDiscount) {
        discount = coupon.maxDiscount;
      }

      // Ensure discount doesn't exceed subtotal
      discount = Math.min(discount, cart.subtotal);
    }

    // Calculate total amount: subtotal - discount + delivery charge
    const deliveryCharge = await getDeliveryCharge();
    const totalAmount = Math.max(0, cart.subtotal - discount + deliveryCharge);

    // Validate that the discount is meaningful (greater than 0)
    if (discount <= 0) {
      return res
        .status(400)
        .json({ message: "This coupon provides no discount for your cart" });
    }

    // Final check on coupon usage limit (prevent race conditions)
    const finalCouponCheck = await prisma.coupon.findUnique({
      where: { code: couponCode },
    });

    if (
      !finalCouponCheck ||
      (finalCouponCheck.usageLimit !== -1 &&
        finalCouponCheck.usedCount >= finalCouponCheck.usageLimit)
    ) {
      return res.status(400).json({ message: "Coupon usage limit exceeded" });
    }

    // Update cart with coupon and calculated values
    const updatedCart = await prisma.cart.update({
      where: { id: cart.id },
      data: {
        couponCode,
        discount,
        totalAmount,
      },
    });

    res.json({
      message: "Coupon applied successfully",
      discount,
      totalAmount,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Remove coupon
router.delete("/remove-coupon", auth, requireCustomer, async (req, res) => {
  try {
    // Get customer profile
    if (!req.user || !req.user.userId) {
      return res.status(400).json({ message: "User ID not found in request" });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });

    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    // Get cart
    const cart = await prisma.cart.findFirst({
      where: { customerId: customer.id },
    });

    if (!cart) return res.status(404).json({ message: "Cart not found" });

    // Remove coupon
    const deliveryCharge = await getDeliveryCharge();
    const updatedCart = await prisma.cart.update({
      where: { id: cart.id },
      data: {
        couponCode: null,
        discount: 0,
        totalAmount: (cart.subtotal || 0) + deliveryCharge,
      },
    });

    res.json({
      message: "Coupon removed successfully",
      totalAmount: updatedCart.totalAmount,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Create order from cart
router.post("/checkout", auth, requireCustomer, async (req, res) => {
  try {
    const { notes, paymentMode, customerName, customerWhatsapp } = req.body;

    // Validate payment mode
    if (!paymentMode || !["COD", "UPI"].includes(paymentMode)) {
      return res
        .status(400)
        .json({ message: "Please select a valid payment method (COD or UPI)" });
    }

    // Get customer profile
    if (!req.user || !req.user.userId) {
      return res.status(400).json({ message: "User ID not found in request" });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
      include: {
        user: true,
      },
    });

    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    // Get cart with all details
    const cart = await prisma.cart.findUnique({
      where: { customerId: customer.id },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        selectedSupplier: {
          include: {
            supplier: true,
          },
        },
        dropoffPoint: true,
      },
    });

    if (!cart || !cart.items.length)
      return res.status(400).json({ message: "Cart is empty" });

    // Validate cart is ready for checkout
    if (
      !cart.selectedSupplierId ||
      !cart.selectedSupplier ||
      !cart.selectedSupplier.supplier
    )
      return res
        .status(400)
        .json({ message: "Please select a valid supplier first" });

    if (!cart.subtotal || !cart.totalAmount)
      return res.status(400).json({ message: "Cart total not calculated" });

    // Check minimum cart value
    const minimumCartValue = await getMinimumCartValue();
    if (cart.subtotal < minimumCartValue) {
      return res.status(400).json({
        message: `Minimum cart value of ₹${minimumCartValue} required for checkout. Current cart value: ₹${cart.subtotal}`,
      });
    }

    // Validate dropoff point is selected
    if (!cart.dropoffPointId)
      return res
        .status(400)
        .json({ message: "Please select a dropoff point for delivery" });

    // Generate order code
    const orderCode =
      "ORD" +
      Date.now().toString().slice(-8) +
      Math.floor(Math.random() * 1000);

    // Get delivery charge
    const deliveryCharge = await getDeliveryCharge();

    // Create order
    const order = await prisma.order.create({
      data: {
        orderCode,
        customerUserId: customer.user.id,
        supplierUserId: cart.selectedSupplierId,
        customerName: customerName || customer.user.name,
        customerMobile: customer.user.phoneNumber,
        customerWhatsapp: customerWhatsapp || customer.whatsappNumber,
        customerEmail: customer.user.email,
        deliveryAddress: `Dropoff Point: ${cart.dropoffPoint.name}`,
        dropoffPointId: cart.dropoffPointId,
        subtotal: cart.subtotal,
        discount: cart.discount || 0,
        deliveryCharge: deliveryCharge,
        couponCode: cart.couponCode,
        totalAmount: cart.totalAmount,
        paymentMode,
        notes,
        // Create order items
        items: {
          create: cart.items.map((item) => ({
            productId: item.productId,
            supplierId: cart.selectedSupplier?.supplier?.id,
            quantity: item.quantity,
            price: item.price,
          })),
        },
      },
    });

    // If coupon was used, increment its usage count
    if (cart.couponCode) {
      await prisma.coupon.update({
        where: { code: cart.couponCode },
        data: {
          usedCount: {
            increment: 1,
          },
        },
      });
    }

    // Clear the cart after successful order
    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    await prisma.cart.update({
      where: { id: cart.id },
      data: {
        selectedSupplierId: null,
        dropoffPointId: null,
        couponCode: null,
        subtotal: null,
        discount: null,
        totalAmount: null,
      },
    });

    // Send SMS confirmation to customer
    // let smsStatus = null;
    // if (customer.user.phoneNumber) {
    //   try {
    //     const smsResult = await sendOrderConfirmationSms({
    //       customerName: customerName || customer.user.name,
    //       orderId: order.orderCode,
    //       paymentMode,
    //       dropoffPoint: cart.dropoffPoint.name,
    //       mobileNumber: customer.user.phoneNumber,
    //       countryCode: "91", // Default to India, can be made configurable
    //     });
    //     smsStatus = smsResult;
    //     console.log("SMS confirmation sent:", smsResult);
    //   } catch (smsError) {
    //     console.error("Failed to send SMS confirmation:", smsError);
    //     smsStatus = { success: false, message: smsError.message };
    //   }
    // }

    res.json({
      message: "Order placed successfully",
      orderId: order.id,
      orderCode: order.orderCode,
      paymentMode,
      totalAmount: cart.totalAmount,
      // smsConfirmation: smsStatus,
    });
  } catch (error) {
    console.error("Checkout error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get available suppliers for cart items
router.get("/available-suppliers", auth, requireCustomer, async (req, res) => {
  try {
    // Get customer profile
    if (!req.user || !req.user.userId) {
      return res.status(400).json({ message: "User ID not found in request" });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: req.user.userId },
    });

    if (!customer)
      return res.status(404).json({ message: "Customer profile not found" });

    // Get cart with items
    const cart = await prisma.cart.findUnique({
      where: { customerId: customer.id },
      include: { items: true },
    });

    if (!cart || !cart.items.length)
      return res.status(400).json({ message: "Cart is empty" });

    // Get products in cart
    const productIds = cart.items.map((item) => item.productId);

    // Find suppliers who have all products
    const supplierPrices = await prisma.supplierPrice.findMany({
      where: {
        productId: { in: productIds },
        isAvailable: true,
      },
      include: {
        supplier: {
          select: {
            shopAddress: true,
            activeYears: true,
            brandsProvided: true,
            rating: true,
            offers: true, // 👈 fetch offers JSON
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        product: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Group by supplier
    const supplierMap = {};
    supplierPrices.forEach((sp) => {
      if (!supplierMap[sp.supplierId]) {
        supplierMap[sp.supplierId] = {
          id: sp.supplier.user.id,
          name: sp.supplier.user.name,
          shopName: sp.supplier.shopName,
          activeYears: sp.supplier.activeYears,
          brands: sp.supplier.brandsProvided,
          rating: sp.supplier.rating,
          shopAddress: sp.supplier.shopAddress,
          offers: sp.supplier.offers, // 👈 add here
          productCount: 0,
          products: {},
          totalPrice: 0,
        };
      }
      console.log(sp.supplier.brandsProvided);

      supplierMap[sp.supplierId].products[sp.productId] = {
        id: sp.productId,
        name: sp.product.name,
        price: sp.price,
      };

      supplierMap[sp.supplierId].productCount++;
    });

    // Filter suppliers that have all products
    const availableSuppliers = Object.values(supplierMap)
      .filter((supplier) => supplier.productCount === productIds.length)
      .map((supplier) => {
        // Calculate total price for each supplier
        cart.items.forEach((item) => {
          if (supplier.products[item.productId]) {
            supplier.totalPrice +=
              supplier.products[item.productId].price * item.quantity;
          }
        });

        return {
          id: supplier.id,
          name: supplier.name,
          shopName: supplier.shopName,
          rating: supplier.rating,
          totalPrice: supplier.totalPrice,
          products: Object.values(supplier.products),
          shopAddress: supplier.shopAddress,
          activeYears: supplier.activeYears,
          brands: supplier.brands,
          brandsProvided: supplier.brands, // Same as brands for API consistency
          offers: supplier.offers,
        };
      })
      .sort((a, b) => a.totalPrice - b.totalPrice); // Sort by lowest price first

    res.json({ availableSuppliers });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
