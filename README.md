# Crackers E-commerce Backend API

A comprehensive backend API for a crackers/fireworks e-commerce platform with multi-role support including customers, suppliers, admins, and transporters.

## Features

### 🛒 Customer Features
- **Compare Functionality**: Compare prices from multiple vendors (up to 50 vendors)
- **Advanced Filtering**: Filter by price range, brand, category, and sorting options
- **Order Management**: Place orders with selected suppliers
- **Coupon System**: Apply discount coupons during checkout
- **Order Tracking**: Track order status and delivery information

### 👨‍💼 Admin Panel
- **Order Management**: Monitor and manage all customer orders
- **Supplier Management**: Register and manage supplier accounts
- **Product Management**: Add, edit, and manage cracker products
- **Coupon Management**: Create and manage discount coupons
- **Customer Management**: View customer details and order history
- **Contact Enquiry Management**: Handle customer contact form submissions
- **Transportation Management**: Assign deliveries to transporters
- **Dashboard Analytics**: Real-time statistics and reports

### 🏪 Supplier Panel
- **Profile Management**: Update shop details and contact information
- **Product Pricing**: Set prices for products in their inventory
- **Order Management**: View and update order status
- **Dashboard**: View sales statistics and recent orders

### 🚚 Transporter Panel
- **Delivery Management**: View assigned deliveries
- **Status Updates**: Update delivery status (assigned, in transit, delivered)
- **Profile Management**: Update vehicle and contact information

## Tech Stack

- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB** - Database
- **Mongoose** - ODM for MongoDB
- **JWT** - Authentication
- **bcryptjs** - Password hashing
- **CORS** - Cross-origin resource sharing

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd crackers2
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   Create a `.env` file in the root directory:
   ```env
   MONGODB_URI=mongodb://localhost:27017/crackers_db
   JWT_SECRET=your_jwt_secret_key_here
   PORT=5000
   ```

4. **Start the server**
   ```bash
   # Development mode
   npm run dev
   
   # Production mode
   npm start
   ```

## API Endpoints

### Authentication (`/api/auth`)
- `POST /register` - Register new user
- `POST /login` - User login
- `POST /logout` - User logout

### Products (`/api/products`)
- `GET /` - Get all products with filters
- `GET /:productId` - Get product by ID
- `GET /categories/list` - Get all product categories
- `GET /brands/list` - Get all available brands
- `POST /` - Add new product (Admin)
- `PUT /:productId` - Update product (Admin)
- `DELETE /:productId` - Delete product (Admin)
- `POST /:productId/supplier-price` - Add supplier price (Supplier)
- `PUT /:productId/supplier-price` - Update supplier price (Supplier)
- `DELETE /:productId/supplier-price` - Remove supplier price (Supplier)

### Orders (`/api/orders`)
- `POST /compare` - Compare vendors for products
- `POST /` - Create new order
- `GET /my-orders` - Get customer orders
- `GET /supplier-orders` - Get supplier orders
- `GET /` - Get all orders (Admin)
- `GET /:orderId` - Get order by ID
- `PATCH /:orderId/status` - Update order status

### Admin (`/api/admin`)
- `GET /dashboard` - Get dashboard statistics
- `GET /orders` - Get all orders with filters
- `PATCH /orders/:orderId/status` - Update order status
- `GET /suppliers` - Get all suppliers
- `POST /suppliers` - Register new supplier
- `PUT /suppliers/:supplierId` - Update supplier
- `GET /products` - Get all products
- `POST /products` - Add new product
- `PUT /products/:productId` - Update product
- `DELETE /products/:productId` - Delete product
- `GET /coupons` - Get all coupons
- `POST /coupons` - Create new coupon
- `PUT /coupons/:couponId` - Update coupon
- `PATCH /coupons/:couponId/toggle` - Toggle coupon status
- `GET /contacts` - Get all contact enquiries
- `PATCH /contacts/:contactId/status` - Update contact status
- `GET /customers` - Get all customers
- `GET /deliveries` - Get all deliveries
- `POST /deliveries` - Assign delivery to transporter
- `PATCH /deliveries/:deliveryId/status` - Update delivery status

### Supplier (`/api/supplier`)
- `GET /profile` - Get supplier profile
- `PUT /profile` - Update supplier profile
- `GET /products` - Get supplier's products
- `POST /products/:productId/price` - Add product price
- `PUT /products/:productId/price` - Update product price
- `DELETE /products/:productId/price` - Remove product price
- `GET /orders` - Get supplier's orders
- `GET /orders/:orderId` - Get order by ID
- `PATCH /orders/:orderId/status` - Update order status
- `GET /dashboard` - Get supplier dashboard

### Transporter (`/api/transporter`)
- `GET /profile` - Get transporter profile
- `PUT /profile` - Update transporter profile
- `GET /deliveries` - Get assigned deliveries
- `GET /deliveries/:deliveryId` - Get delivery by ID
- `PATCH /deliveries/:deliveryId/status` - Update delivery status
- `GET /dashboard` - Get transporter dashboard

### Contact (`/api/contact`)
- `POST /` - Submit contact form

## Database Models

### User
- Supports multiple roles: customer, supplier, admin, transporter
- Role-specific fields for each user type
- Authentication and authorization

### Product
- Product information with categories
- Original MRP set by admin
- Supplier pricing array
- Active/inactive status

### Order
- Customer order details
- Selected supplier
- Order items with quantities and prices
- Order status tracking
- Coupon application

### Coupon
- Discount codes with validation
- Fixed or percentage discounts
- Usage limits and validity periods

### Delivery
- Transportation details
- Vehicle and driver information
- Delivery status tracking

### Contact
- Customer contact form submissions
- Status management for admin responses

## Role-Based Access Control

### Customer
- Browse products and compare vendors
- Place orders and track status
- Apply coupons during checkout

### Supplier
- Manage product pricing
- View and update order status
- Access supplier dashboard

### Admin
- Full system access
- Manage all users, products, orders
- Create and manage coupons
- Handle contact enquiries
- Assign deliveries to transporters

### Transporter
- View assigned deliveries
- Update delivery status
- Access limited delivery information

## API Usage Examples

### Customer Registration
```javascript
POST /api/auth/register
{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "password123",
  "role": "customer",
  "accountInfo": {
    "name": "John Doe",
    "phone": "1234567890",
    "whatsappNumber": "1234567890",
    "district": "Chennai",
    "taluk": "Chennai Central",
    "pickupPoint": "Central Station"
  }
}
```

### Compare Vendors
```javascript
POST /api/orders/compare
{
  "productIds": ["product_id_1", "product_id_2"]
}
```

### Place Order
```javascript
POST /api/orders
{
  "selectedSupplier": "supplier_id",
  "items": [
    {
      "productId": "product_id",
      "quantity": 2
    }
  ],
  "customerDetails": {
    "name": "John Doe",
    "mobile": "1234567890",
    "whatsappNumber": "1234567890",
    "district": "Chennai",
    "taluk": "Chennai Central",
    "pickupPoint": "Central Station"
  },
  "couponCode": "SAVE10"
}
```

## Security Features

- JWT-based authentication
- Role-based access control
- Password hashing with bcrypt
- Input validation and sanitization
- CORS configuration
- Rate limiting (optional)

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/crackers_db` |
| `JWT_SECRET` | JWT secret key | Required |
| `PORT` | Server port | `5000` |

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the ISC License.

## Support

For support and questions, please contact the development team.
