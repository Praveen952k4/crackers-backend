# Cart Structure Migration Plan

This document outlines the steps to migrate from the current flat cart structure to the new split cart/cart items structure.

## Database Migration

The migration will be applied in two steps:

1. **Schema Migration**: Apply the Prisma migration to create the new structure
2. **Data Migration**: Move existing cart data to the new structure

## Data Migration Script

Create a script to migrate existing cart data:

```javascript
// scripts/migrate-cart-data.js
const { prisma } = require("../lib/prisma");

async function migrateCartData() {
  console.log("Starting cart data migration...");

  try {
    // 1. Get all customers with cart items
    const customers = await prisma.customer.findMany({
      include: {
        cart: true,
      },
    });

    console.log(`Found ${customers.length} customers to process`);

    // 2. For each customer, create a new cart and move items
    for (const customer of customers) {
      if (!customer.cart || customer.cart.length === 0) {
        console.log(`Customer ${customer.id}: No cart items found`);
        continue;
      }

      console.log(
        `Customer ${customer.id}: Migrating ${customer.cart.length} cart items`
      );

      // Create a new cart for the customer
      const newCart = await prisma.cart.create({
        data: {
          customerId: customer.id,
          subtotal: 0,
          totalAmount: 0,
        },
      });

      // Migrate each cart item
      for (const oldCartItem of customer.cart) {
        await prisma.cartItem.create({
          data: {
            cartId: newCart.id,
            productId: oldCartItem.productId,
            quantity: oldCartItem.quantity,
          },
        });
      }

      // Log completion
      console.log(`Customer ${customer.id}: Migration completed`);
    }

    console.log("Cart data migration completed successfully");
  } catch (error) {
    console.error("Error during cart data migration:", error);
  }
}

migrateCartData()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Fatal error during migration:", err);
    process.exit(1);
  });
```

## Deployment Steps

1. **Prepare for Deployment**:

   - Backup the database
   - Schedule maintenance window if needed

2. **Deploy Changes**:

   - Deploy the new schema changes
   - Run the data migration script
   - Deploy updated API endpoints

3. **Verify Deployment**:
   - Check a sample of customer carts to ensure data was migrated correctly
   - Test all cart-related endpoints

## Rollback Plan

If issues are encountered:

1. Restore database from backup
2. Revert API code changes
3. Deploy original schema

## Post-Migration Cleanup

After confirming the migration was successful:

1. Remove any deprecated endpoints
2. Update frontend applications to use the new API structure
3. Document the new structure for development teams
