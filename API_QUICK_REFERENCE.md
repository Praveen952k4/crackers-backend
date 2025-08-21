# API Quick Reference Guide

## Base URL:

**Development:** `http://localhost:5000`
**Production:** `https://your-app-name.vercel.app`

---

## 🔐 Authentication

| Method | Endpoint                | Description           | Auth Required |
| ------ | ----------------------- | --------------------- | ------------- |
| POST   | `/api/auth/register`    | Register new user     | No            |
| POST   | `/api/auth/login`       | Login user            | No            |
| POST   | `/api/auth/logout`      | Logout user           | Yes           |
| POST   | `/api/auth/request-otp` | Request OTP for login | No            |
| POST   | `/api/auth/verify-otp`  | Verify OTP and login  | No            |

---

## 🏥 Health Check

| Method | Endpoint  | Description      | Auth Required |
| ------ | --------- | ---------------- | ------------- |
| GET    | `/health` | Check API status | No            |

---

## 🛍️ Products (Public)

| Method | Endpoint                        | Description                   | Auth Required |
| ------ | ------------------------------- | ----------------------------- | ------------- |
| GET    | `/api/products`                 | Get all products with filters | No            |
| GET    | `/api/products/categories/list` | Get product categories        | No            |
| GET    | `/api/products/brands/list`     | Get available brands          | No            |
| GET    | `/api/products/:productId`      | Get specific product          | No            |

---

## 🛍️ Products (Admin Only)

| Method | Endpoint                   | Description     | Auth Required |
| ------ | -------------------------- | --------------- | ------------- |
| POST   | `/api/products`            | Add new product | Admin         |
| PUT    | `/api/products/:productId` | Update product  | Admin         |
| DELETE | `/api/products/:productId` | Delete product  | Admin         |

---

## 🛍️ Products (Supplier Only)

| Method | Endpoint                                  | Description           | Auth Required |
| ------ | ----------------------------------------- | --------------------- | ------------- |
| POST   | `/api/products/:productId/supplier-price` | Add supplier price    | Supplier      |
| PUT    | `/api/products/:productId/supplier-price` | Update supplier price | Supplier      |
| DELETE | `/api/products/:productId/supplier-price` | Remove supplier price | Supplier      |

---

## 📦 Orders (Customer Only)

| Method | Endpoint                | Description         | Auth Required |
| ------ | ----------------------- | ------------------- | ------------- |
| POST   | `/api/orders/compare`   | Compare vendors     | Customer      |
| POST   | `/api/orders`           | Create new order    | Customer      |
| GET    | `/api/orders/my-orders` | Get customer orders | Customer      |

---

## 📦 Orders (Supplier Only)

| Method | Endpoint                      | Description         | Auth Required |
| ------ | ----------------------------- | ------------------- | ------------- |
| GET    | `/api/orders/supplier-orders` | Get supplier orders | Supplier      |

---

## 📦 Orders (Admin Only)

| Method | Endpoint                      | Description         | Auth Required  |
| ------ | ----------------------------- | ------------------- | -------------- |
| GET    | `/api/orders`                 | Get all orders      | Admin          |
| PATCH  | `/api/orders/:orderId/status` | Update order status | Admin/Supplier |

---

## 📦 Orders (General)

| Method | Endpoint               | Description       | Auth Required |
| ------ | ---------------------- | ----------------- | ------------- |
| GET    | `/api/orders/:orderId` | Get order details | Yes           |

---

## 👨‍💼 Admin Panel

| Method | Endpoint                                   | Description            | Auth Required |
| ------ | ------------------------------------------ | ---------------------- | ------------- |
| GET    | `/api/admin/dashboard`                     | Admin dashboard stats  | Admin         |
| GET    | `/api/admin/orders`                        | Get all orders         | Admin         |
| PATCH  | `/api/admin/orders/:orderId/status`        | Update order status    | Admin         |
| GET    | `/api/admin/suppliers`                     | Get all suppliers      | Admin         |
| POST   | `/api/admin/suppliers`                     | Register supplier      | Admin         |
| PUT    | `/api/admin/suppliers/:supplierId`         | Update supplier        | Admin         |
| GET    | `/api/admin/products`                      | Get all products       | Admin         |
| POST   | `/api/admin/products`                      | Add product            | Admin         |
| PUT    | `/api/admin/products/:productId`           | Update product         | Admin         |
| DELETE | `/api/admin/products/:productId`           | Delete product         | Admin         |
| GET    | `/api/admin/coupons`                       | Get all coupons        | Admin         |
| POST   | `/api/admin/coupons`                       | Create coupon          | Admin         |
| PUT    | `/api/admin/coupons/:couponId`             | Update coupon          | Admin         |
| PATCH  | `/api/admin/coupons/:couponId/toggle`      | Toggle coupon          | Admin         |
| GET    | `/api/admin/contacts`                      | Get contact enquiries  | Admin         |
| PATCH  | `/api/admin/contacts/:contactId/status`    | Update contact status  | Admin         |
| GET    | `/api/admin/customers`                     | Get all customers      | Admin         |
| GET    | `/api/admin/deliveries`                    | Get all deliveries     | Admin         |
| POST   | `/api/admin/deliveries`                    | Assign delivery        | Admin         |
| PATCH  | `/api/admin/deliveries/:deliveryId/status` | Update delivery status | Admin         |

---

## 🏪 Supplier Panel

| Method | Endpoint                                  | Description             | Auth Required |
| ------ | ----------------------------------------- | ----------------------- | ------------- |
| GET    | `/api/supplier/profile`                   | Get supplier profile    | Supplier      |
| PUT    | `/api/supplier/profile`                   | Update supplier profile | Supplier      |
| GET    | `/api/supplier/products`                  | Get supplier products   | Supplier      |
| POST   | `/api/supplier/products/:productId/price` | Add product price       | Supplier      |
| PUT    | `/api/supplier/products/:productId/price` | Update product price    | Supplier      |
| DELETE | `/api/supplier/products/:productId/price` | Remove product price    | Supplier      |
| GET    | `/api/supplier/orders`                    | Get supplier orders     | Supplier      |
| GET    | `/api/supplier/orders/:orderId`           | Get order details       | Supplier      |
| PATCH  | `/api/supplier/orders/:orderId/status`    | Update order status     | Supplier      |
| GET    | `/api/supplier/dashboard`                 | Supplier dashboard      | Supplier      |

---

## 🚚 Transporter Panel

| Method | Endpoint                                         | Description                | Auth Required |
| ------ | ------------------------------------------------ | -------------------------- | ------------- |
| GET    | `/api/transporter/profile`                       | Get transporter profile    | Transporter   |
| PUT    | `/api/transporter/profile`                       | Update transporter profile | Transporter   |
| GET    | `/api/transporter/deliveries`                    | Get assigned deliveries    | Transporter   |
| GET    | `/api/transporter/deliveries/:deliveryId`        | Get delivery details       | Transporter   |
| PATCH  | `/api/transporter/deliveries/:deliveryId/status` | Update delivery status     | Transporter   |
| GET    | `/api/transporter/dashboard`                     | Transporter dashboard      | Transporter   |

---

## 📞 Contact

| Method | Endpoint       | Description         | Auth Required |
| ------ | -------------- | ------------------- | ------------- |
| POST   | `/api/contact` | Submit contact form | No            |

---

## 👤 Account Management

| Method | Endpoint                           | Description               | Auth Required |
| ------ | ---------------------------------- | ------------------------- | ------------- |
| GET    | `/api/account/me`                  | Get user profile          | Yes           |
| PUT    | `/api/account/me`                  | Update user profile       | Yes           |
| POST   | `/api/account/me/addresses`        | Add address (Customer)    | Customer      |
| DELETE | `/api/account/me/addresses/:idx`   | Delete address (Customer) | Customer      |
| PUT    | `/api/account/me/supplier-info`    | Update supplier info      | Supplier      |
| PUT    | `/api/account/me/transporter-info` | Update transporter info   | Transporter   |
| PUT    | `/api/account/blacklist/:id`       | Blacklist user (Admin)    | Admin         |
| GET    | `/api/account/users`               | Get all users (Admin)     | Admin         |

---

## 🔑 Authentication Headers

```
Authorization: Bearer <your-jwt-token>
```

---

## 📝 Common Query Parameters

### Products

- `category` - Filter by category
- `search` - Search in product name
- `minPrice` / `maxPrice` - Price range filter
- `brand` - Filter by brand
- `sort` - Sort by: `price_asc`, `price_desc`, `name_asc`, `name_desc`
- `page` - Page number
- `limit` - Items per page

### Orders (Admin)

- `page` - Page number
- `limit` - Items per page
- `status` - Filter by order status
- `supplier` - Filter by supplier ID

### Users (Admin)

- `role` - Filter by user role
- `search` - Search in username or name
- `page` - Page number
- `limit` - Items per page

---

## 🚨 Common Error Codes

- `400` - Bad Request (Invalid data)
- `401` - Unauthorized (No token)
- `403` - Forbidden (Insufficient permissions)
- `404` - Not Found
- `500` - Internal Server Error

---

## 🧪 Testing Examples

### Register Customer

```bash
curl -X POST https://your-app-name.vercel.app/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "password": "password123",
    "role": "customer",
    "accountInfo": {
      "firstName": "Test",
      "lastName": "User",
      "mobileNumber": "+919876543210"
    }
  }'
```

### Login

```bash
curl -X POST https://your-app-name.vercel.app/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "password": "password123"
  }'
```

### Request OTP

```bash
curl -X POST https://your-app-name.vercel.app/api/auth/request-otp \
  -H "Content-Type: application/json" \
  -d '{
    "type": "email",
    "destination": "user@example.com"
  }'
```

### Verify OTP

```bash
curl -X POST https://your-app-name.vercel.app/api/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "type": "email",
    "destination": "user@example.com",
    "otp": "123456"
  }'
```

### Get Products

```bash
curl -X GET "https://your-app-name.vercel.app/api/products?category=rockets&sort=price_asc"
```

### Get Products (with auth)

```bash
curl -X GET https://your-app-name.vercel.app/api/products \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### Health Check

```bash
curl -X GET https://your-app-name.vercel.app/health
```

---

## 📊 Response Formats

### Success Response

```json
{
  "message": "Operation successful",
  "data": {...}
}
```

### Error Response

```json
{
  "message": "Error description",
  "error": "Detailed error info"
}
```

### Paginated Response

```json
{
  "data": [...],
  "totalPages": 5,
  "currentPage": 1,
  "total": 50
}
```

---

## 🚀 Deployment Information

### Vercel Configuration

- **vercel.json** - Deployment configuration
- **package.json** - Updated with Vercel scripts
- **index.js** - Vercel-compatible server setup

### Environment Variables (Production)

```
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/crackers_db?retryWrites=true&w=majority
JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters
NODE_ENV=production
MODE=production # Set to 'development' for dev environment OTP features
FRONTEND_URL=https://your-frontend-domain.vercel.app
```

### Production Features

- Rate limiting (100 requests/15min per IP)
- Security headers with Helmet
- CORS configuration for production
- Graceful shutdown handling
- MongoDB Atlas integration ready

### Deployment Steps

1. Set up MongoDB Atlas
2. Configure Vercel environment variables
3. Deploy using Vercel CLI or Dashboard
4. Update CORS origins for your frontend
5. Test all endpoints

For detailed deployment instructions, see `VERCEL_DEPLOYMENT.md`.

---

This quick reference covers all the main endpoints in your Crackers E-commerce Backend API. For detailed documentation with examples, see `API_DOCUMENTATION.md`.
