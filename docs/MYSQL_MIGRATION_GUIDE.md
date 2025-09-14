# MySQL Migration Guide for GoDaddy Hosting

## Overview

This guide will help you migrate your Prisma application from PostgreSQL to MySQL on GoDaddy hosting.

## Prerequisites

1. GoDaddy shared hosting or VPS with MySQL database
2. MySQL database credentials from GoDaddy cPanel
3. Node.js application deployed on GoDaddy or external hosting

## Step 1: Get Your GoDaddy MySQL Database Details

1. **Login to GoDaddy cPanel**
2. **Navigate to MySQL Databases**
3. **Create a new database** (if not already created):

   - Database name: `your_account_databasename`
   - Note: GoDaddy usually prefixes database names with your account name

4. **Create/Get MySQL user**:

   - Username: Usually prefixed with your account name
   - Password: Use a strong password
   - Grant all privileges to the database

5. **Note down these details**:
   - **Hostname**: Usually `localhost` or specific server (e.g., `mysql.godaddy.com`)
   - **Username**: `youraccount_username`
   - **Password**: Your chosen password
   - **Database Name**: `youraccount_databasename`
   - **Port**: `3306` (default MySQL port)

## Step 2: Update Your DATABASE_URL

Replace your current DATABASE_URL in the `.env` file with the MySQL connection string:

```bash
# Replace with your actual GoDaddy MySQL credentials
DATABASE_URL="mysql://youraccount_username:your_password@localhost:3306/youraccount_databasename"
```

### Example:

If your GoDaddy account is `johndoe123` and you created:

- Database: `johndoe123_crackers`
- User: `johndoe123_user`
- Password: `SecurePass123!`

Your DATABASE_URL would be:

```bash
DATABASE_URL="mysql://johndoe123_user:SecurePass123!@localhost:3306/johndoe123_crackers"
```

## Step 3: Clear Existing Migrations

Since we're switching database providers, we need to start fresh with migrations:

```cmd
# Delete existing migration files (keep migration_lock.toml)
rmdir /s prisma\migrations\20250820134412_testv1
rmdir /s prisma\migrations\20250822173011_remove_username_field
rmdir /s prisma\migrations\20250822173637_add_phone_number
rmdir /s prisma\migrations\20250823075232_user_table_rewrite
rmdir /s prisma\migrations\20250824081000_add_supplier_rating
rmdir /s prisma\migrations\20250824114117_refactor_customer_supplier_transporter_pk
rmdir /s prisma\migrations\20250824144116_refactor_customer_supplier_transporter_pk
rmdir /s prisma\migrations\20250825144145_add_dropoff_points
rmdir /s prisma\migrations\20250825180412_add_product_categories
rmdir /s prisma\migrations\20250825181954_simplify_customer_model
rmdir /s prisma\migrations\20250825190000_cart_structure_update
rmdir /s prisma\migrations\20250830000000_add_payment_mode
rmdir /s prisma\migrations\20250830113710_add_notice_model
rmdir /s prisma\migrations\20250831102431_add_verification_id_to_otp
```

## Step 4: Generate Fresh Migration

```cmd
# Generate a new migration for MySQL
npx prisma migrate dev --name init_mysql
```

## Step 5: Deploy to Production

When deploying to GoDaddy:

```cmd
# Deploy the migration to production database
npx prisma migrate deploy
```

## Step 6: Generate Prisma Client

```cmd
# Generate the updated Prisma client
npx prisma generate
```

## Important Changes Made for MySQL Compatibility

1. **Database Provider**: Changed from `postgresql` to `mysql`
2. **Array Fields**: Converted `String[]` fields to `Json` type:
   - `Supplier.brandsProvided`: Now `Json` (store as JSON array)
   - `Supplier.offers`: Now `Json` (store as JSON array)
3. **ID Generation**: Changed `@default(cuid())` to `@default(uuid())` for MySQL compatibility

## Code Changes Required

### Working with Array Fields in JavaScript

Since `brandsProvided` and `offers` are now JSON fields, update your application code:

```javascript
// OLD (PostgreSQL array):
const supplier = await prisma.supplier.create({
  data: {
    brandsProvided: ["Brand1", "Brand2", "Brand3"],
    offers: ["Offer1", "Offer2"],
  },
});

// NEW (MySQL JSON):
const supplier = await prisma.supplier.create({
  data: {
    brandsProvided: ["Brand1", "Brand2", "Brand3"], // Still works the same
    offers: ["Offer1", "Offer2"], // Still works the same
  },
});

// Querying remains the same - Prisma handles JSON serialization
const suppliers = await prisma.supplier.findMany({
  where: {
    brandsProvided: {
      array_contains: "Brand1", // This still works
    },
  },
});
```

## Troubleshooting

### Common Issues:

1. **Connection Refused**:

   - Verify hostname (might be IP address instead of localhost)
   - Check if remote connections are allowed in GoDaddy settings

2. **Access Denied**:

   - Verify username/password
   - Ensure user has proper privileges on the database

3. **Database Not Found**:

   - Check exact database name (case-sensitive)
   - Verify database exists in GoDaddy cPanel

4. **SSL/TLS Issues**:
   - Add `?sslmode=REQUIRED` to connection string if needed
   - Or use `?ssl=true` for MySQL

### Testing Connection

You can test your connection with:

```cmd
npx prisma db pull
```

This should connect to your MySQL database and show the schema.

## Data Migration (if needed)

If you have existing data in PostgreSQL that needs to be migrated:

1. **Export from PostgreSQL** using pg_dump
2. **Convert data format** (arrays to JSON)
3. **Import to MySQL** using mysql command line or phpMyAdmin in GoDaddy cPanel

Note: This requires manual data transformation due to the array field changes.
