// scripts/migrate-cart-data.js
const { prisma } = require("../lib/prisma");

async function migrateCartData() {
  console.log("Starting cart data migration...");

  try {
    // 1. Get all customers with cart items (using the old structure)
    // Note: By the time this script runs, the schema will have changed, so we can't query directly
    // This is just a conceptual example. In practice, you might need to query the database directly
    // or have exported the data before the migration

    const customers = await prisma.$queryRaw`
      SELECT DISTINCT c.id as "customerId" 
      FROM "Customer" c
      JOIN "Cart" cart ON cart."customerId" = c.id
    `;

    console.log(`Found ${customers.length} customers to process`);

    // 2. For each customer, create a new cart if they don't already have one
    for (const customerData of customers) {
      const customerId = customerData.customerId;

      // Check if customer already has a new cart (from the migration)
      const existingCart = await prisma.cart.findUnique({
        where: { customerId },
      });

      if (existingCart) {
        console.log(`Customer ${customerId}: Cart already exists`);
        continue;
      }

      // Get the old cart items from a temporary backup or direct DB query
      const oldCartItems = await prisma.$queryRaw`
        SELECT id, "productId", quantity FROM "CartItemsBackup" WHERE "customerId" = ${customerId}
      `;

      if (!oldCartItems || oldCartItems.length === 0) {
        console.log(`Customer ${customerId}: No cart items found`);
        continue;
      }

      console.log(
        `Customer ${customerId}: Migrating ${oldCartItems.length} cart items`
      );

      // Create a new cart for the customer
      const newCart = await prisma.cart.create({
        data: {
          customerId,
          subtotal: 0,
          totalAmount: 0,
        },
      });

      // Migrate each cart item
      for (const oldCartItem of oldCartItems) {
        await prisma.cartItem.create({
          data: {
            cartId: newCart.id,
            productId: oldCartItem.productId,
            quantity: oldCartItem.quantity,
          },
        });
      }

      // Log completion
      console.log(`Customer ${customerId}: Migration completed`);
    }

    console.log("Cart data migration completed successfully");
  } catch (error) {
    console.error("Error during cart data migration:", error);
  }
}

migrateCartData()
  .then(() => {
    console.log("Migration script finished");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Fatal error during migration:", err);
    process.exit(1);
  });
