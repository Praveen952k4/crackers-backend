# Supplier Routes

This directory contains the API routes related to supplier functionality in the Crackers E-commerce platform.

## Structure

- **index.js**: The main router that combines all sub-routes
- **profile.js**: Profile management routes
- **products.js**: Product management routes
- **orders.js**: Order management routes
- **dashboard.js**: Dashboard statistics routes

## API Endpoints

### Profile Routes

- `GET /api/supplier/profile`: Get supplier profile
- `PUT /api/supplier/profile`: Update supplier profile

### Product Routes

- `GET /api/supplier/products`: Get all products with supplier prices
- `POST /api/supplier/products/:productId/price`: Add price for a product
- `PUT /api/supplier/products/:productId/price`: Update price for a product
- `DELETE /api/supplier/products/:productId/price`: Remove price for a product

### Order Routes

- `GET /api/supplier/orders`: Get all orders for the supplier
- `GET /api/supplier/orders/:orderId`: Get a specific order details
- `PATCH /api/supplier/orders/:orderId/status`: Update order status

### Dashboard Routes

- `GET /api/supplier/dashboard`: Get dashboard statistics for the supplier
