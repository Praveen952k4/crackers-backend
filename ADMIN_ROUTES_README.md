# Admin Routes Refactoring

The admin.js file has been restructured into multiple smaller files for better maintainability. Here's a summary of the changes:

## Changes Made

1. Created a new folder structure:

   - Created `routes/admin/` directory
   - Split admin.js into multiple files based on functionality
   - Created an index.js file to combine all routers
   - Created admin-main.js to replace the original admin.js
   - Updated index.js to use the new admin-main.js file

2. Organized admin routes by functionality:

   - `orders.js`: Order management endpoints
   - `suppliers.js`: Supplier management endpoints
   - `products.js`: Product and category management endpoints
   - `coupons.js`: Coupon management endpoints
   - `contacts.js`: Contact enquiry management endpoints
   - `customers.js`: Customer management endpoints
   - `transportation.js`: Transportation and delivery management endpoints
   - `dropoff-points.js`: Dropoff point management endpoints
   - `dashboard.js`: Dashboard statistics endpoints

3. Fixed a bug in the coupon toggle endpoint that was causing 404 responses regardless of whether the coupon existed.

4. Updated all endpoint paths to be relative to their router (e.g., removed '/products' prefix from routes in products.js since the router is already mounted at '/products').

5. Updated references from `category` to `productCategory` and `categoryId` to match the updated schema.

## How to Test

1. Start the server:

   ```
   npm start
   ```

2. Test the admin endpoints to ensure they work as expected. All existing endpoints should continue to work with the same URLs.

3. If you encounter any issues, you can revert back to the original admin.js file by changing:
   ```javascript
   const adminRoutes = require("./routes/admin-main");
   ```
   back to:
   ```javascript
   const adminRoutes = require("./routes/admin");
   ```
   in index.js.

## Benefits of the Refactoring

1. Improved code organization and maintainability
2. Easier debugging - each module handles a specific function
3. Better code reuse and separation of concerns
4. Reduced file size makes code more manageable
5. Easier to extend with new functionality in the future
