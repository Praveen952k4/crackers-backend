# Crackers E-commerce Backend API Documentation

## Table of Contents

1. [Base URL & Authentication](#base-url--authentication)
2. [Health Check](#health-check)
3. [Authentication Endpoints](#authentication-endpoints)
4. [Product Endpoints](#product-endpoints)
5. [Order Endpoints](#order-endpoints)
6. [Admin Panel Endpoints](#admin-panel-endpoints)
7. [Supplier Panel Endpoints](#supplier-panel-endpoints)
8. [Transporter Panel Endpoints](#transporter-panel-endpoints)
9. [Contact Endpoints](#contact-endpoints)
10. [Account Management Endpoints](#account-management-endpoints)
11. [Error Responses](#error-responses)
12. [Role-Based Access Control](#role-based-access-control)
13. [Deployment Information](#deployment-information)

---

## Base URL & Authentication

**Development URL:** `http://localhost:5000`
**Production URL:** `https://your-app-name.vercel.app`

**Authentication:** Most endpoints require JWT authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

---

## Health Check

### GET /health

Check if the API is running.

**Response:**

```json
{
  "status": "OK",
  "message": "Crackers E-commerce API is running",
  "timestamp": "2025-08-13T11:35:18.826Z",
  "environment": "production"
}
```

---

## Authentication Endpoints

### POST /api/auth/register

Register a new user.

**Request Body:**

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "phoneNumber": "+919876543210",
  "role": "customer",
  "whatsappNumber": "+919876543210", // Optional, for customers
  "shopName": "Fireworks Shop", // Required for suppliers
  "shopAddress": "123 Main St", // Required for suppliers
  "vehicleName": "Truck 1", // Required for transporters
  "vehicleNumber": "TN01AB1234" // Required for transporters
}
```

**Response:**

```json
{
  "message": "User registered successfully",
  "user": {
    "id": "64f8a1b2c3d4e5f6a7b8c9d0",
    "name": "John Doe",
    "email": "john@example.com",
    "phoneNumber": "+919876543210",
    "role": "customer",
    "isFullyRegistered": false,
    "profile": {
      "id": "64f8a1b2c3d4e5f6a7b8c9d1",
      "whatsappNumber": "+919876543210",
      "addresses": []
    }
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### POST /api/auth/login

Login with email/phone and password.

**Request Body:**

```json
{
  "email": "john@example.com", // Either email or phoneNumber is required
  "phoneNumber": "+919876543210", // Either email or phoneNumber is required
  "password": "securepassword123"
}
```

**Response:**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "64f8a1b2c3d4e5f6a7b8c9d0",
    "name": "John Doe",
    "email": "john@example.com",
    "phoneNumber": "+919876543210",
    "role": "customer",
    "isFullyRegistered": true,
    "profile": {
      // For Customer
      "whatsappNumber": "+919876543210",
      "addresses": [...],
      "kycStatus": "verified"
      // OR for Supplier
      "shopName": "Fireworks Shop",
      "shopAddress": "123 Main St",
      "activeYears": 5,
      "brandsProvided": ["Standard", "Premium"]
      // OR for Transporter
      "vehicleName": "Truck 1",
      "vehicleNumber": "TN01AB1234",
      "driverContactNumber": "+919876543212"
    }
  }
}
```

### POST /api/auth/logout

Logout (client-side token removal).

**Headers:** `Authorization: Bearer <token>`

**Response:**

```json
{
  "message": "Logged out successfully"
}
```

### POST /api/auth/request-otp

Request an OTP for login via email or phone.

**Request Body:**

```json
{
  "type": "email", // or "phone"
  "destination": "user@example.com" // or phone number
}
```

**Response (Production):**

```json
{
  "message": "OTP sent successfully"
}
```

**Response (Development Mode):**

```json
{
  "message": "OTP sent successfully",
  "dev": {
    "otp": "123456"
  }
}
```

### POST /api/auth/verify-otp

Verify OTP and login.

**Request Body:**

```json
{
  "type": "email", // or "phone"
  "destination": "user@example.com", // or phone number
  "otp": "123456"
}
```

**Response:**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "64f8a1b2c3d4e5f6a7b8c9d0",
    "username": "john_doe",
    "email": "john@example.com",
    "role": "customer"
  }
}
```

**Error Responses:**

- `400`: Invalid OTP or expired OTP
- `404`: User not found
- `403`: User is blacklisted

---

## Product Endpoints

### GET /api/products

Get list of all products.

**Query Parameters:**

- `category`: Filter by product category
- `supplierId`: Filter by supplier ID
- `minPrice`: Minimum price filter
- `maxPrice`: Maximum price filter
- `search`: Search in name and description
- `inStock`: Filter in-stock items (true/false)
- `brand`: Filter by brand
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 20)
- `sort`: Sort field (price, name, createdAt)
- `order`: Sort order (asc, desc)

**Response:**

```json
{
  "products": [
    {
      "id": "64f8a1b2c3d4e5f6a7b8c9d0",
      "name": "Premium Sparklers",
      "description": "Long-lasting sparklers",
      "category": "sparklers",
      "brand": "Standard",
      "price": {
        "mrp": 99.99,
        "discounted": 89.99,
        "bulk": {
          "minimum": 1000,
          "price": 79.99
        }
      },
      "images": [
        {
          "url": "https://example.com/image1.jpg",
          "alt": "Product front view"
        }
      ],
      "stock": {
        "available": 1000,
        "reserved": 200,
        "bundle": 20,
        "minOrder": 40,
        "maxOrder": 2000
      },
      "specifications": {
        "length": "10 inches",
        "duration": "5 minutes",
        "pieces": 10
      },
      "supplier": {
        "id": "64f8a1b2c3d4e5f6a7b8c9d1",
        "name": "Supplier Name",
        "shopName": "Fireworks Paradise",
        "rating": 4.5
      },
      "ratings": {
        "average": 4.2,
        "count": 150
      },
      "isAvailable": true,
      "createdAt": "2025-08-13T11:35:18.826Z",
      "updatedAt": "2025-08-13T11:35:18.826Z"
    }
  ],
  "total": 100,
  "page": 1,
  "totalPages": 5,
  "filters": {
    "categories": ["sparklers", "rockets", "fountains"],
    "brands": ["Standard", "Premium", "Deluxe"],
    "priceRange": {
      "min": 10,
      "max": 5000
    }
  }
}
```

### GET /api/products/featured

Get featured products for homepage.

**Response:** Same as GET /api/products but with curated featured products.

### GET /api/products/categories

Get product categories with metadata.

**Response:**

```json
{
  "categories": [
    {
      "id": "sparklers",
      "name": "Sparklers",
      "description": "Hand-held sparkling fireworks",
      "image": "https://example.com/sparklers.jpg",
      "productsCount": 45,
      "subcategories": [
        {
          "id": "color-sparklers",
          "name": "Color Sparklers",
          "productsCount": 15
        }
      ]
    }
  ]
}
```

### GET /api/products/brands

Get product brands with metadata.

**Response:**

```json
{
  "brands": [
    {
      "id": "standard",
      "name": "Standard",
      "description": "Quality fireworks at standard prices",
      "logo": "https://example.com/standard-logo.png",
      "productsCount": 200
    }
  ]
}
```

### GET /api/products/:id

Get a single product by ID with complete details.

**Response:** Single product object with additional details:

```json
{
  "id": "64f8a1b2c3d4e5f6a7b8c9d0",
  "name": "Premium Sparklers",
  "description": "Long-lasting sparklers",
  "category": "sparklers",
  "brand": "Standard",
  "price": {
    "mrp": 99.99,
    "discounted": 89.99,
    "bulk": {
      "minimum": 1000,
      "price": 79.99
    }
  },
  "images": [
    {
      "url": "https://example.com/image1.jpg",
      "alt": "Product front view"
    }
  ],
  "stock": {
    "available": 1000,
    "reserved": 200,
    "bundle": 20,
    "minOrder": 40,
    "maxOrder": 2000
  },
  "specifications": {
    "length": "10 inches",
    "duration": "5 minutes",
    "pieces": 10,
    "safety": {
      "minimumAge": 12,
      "safetyInstructions": [
        "Use under adult supervision",
        "Keep away from face"
      ]
    }
  },
  "supplier": {
    "id": "64f8a1b2c3d4e5f6a7b8c9d1",
    "name": "Supplier Name",
    "shopName": "Fireworks Paradise",
    "rating": 4.5,
    "activeYears": 5,
    "responseTime": "2 hours",
    "fulfillmentRate": 98
  },
  "ratings": {
    "average": 4.2,
    "count": 150,
    "distribution": {
      "5": 80,
      "4": 40,
      "3": 20,
      "2": 8,
      "1": 2
    },
    "reviews": [
      {
        "id": "64f8a1b2c3d4e5f6a7b8c9d2",
        "rating": 5,
        "comment": "Great product!",
        "user": {
          "name": "John D.",
          "isVerifiedPurchaser": true
        },
        "createdAt": "2025-08-13T11:35:18.826Z"
      }
    ]
  },
  "variants": [
    {
      "id": "64f8a1b2c3d4e5f6a7b8c9d3",
      "name": "Large Pack",
      "pieces": 20,
      "price": 159.99
    }
  ],
  "relatedProducts": [
    {
      "id": "64f8a1b2c3d4e5f6a7b8c9d4",
      "name": "Color Sparklers",
      "price": {
        "mrp": 79.99
      },
      "thumbnail": "https://example.com/thumb.jpg"
    }
  ],
  "isAvailable": true,
  "createdAt": "2025-08-13T11:35:18.826Z",
  "updatedAt": "2025-08-13T11:35:18.826Z"
}
```

### POST /api/products (Supplier Only)

Create new product. Required fields marked with \*.

**Request Body:**

```json
{
  "name": "Premium Sparklers", // *
  "description": "Long-lasting sparklers",
  "category": "sparklers", // *
  "brand": "Standard", // *
  "price": {
    // *
    "mrp": 99.99,
    "discounted": 89.99,
    "bulk": {
      "minimum": 1000,
      "price": 79.99
    }
  },
  "images": [
    {
      "url": "https://example.com/image1.jpg",
      "alt": "Product front view"
    }
  ],
  "stock": {
    // *
    "available": 1000,
    "bundle": 20,
    "minOrder": 40,
    "maxOrder": 2000
  },
  "specifications": {
    "length": "10 inches",
    "duration": "5 minutes",
    "pieces": 10,
    "safety": {
      "minimumAge": 12,
      "safetyInstructions": [
        "Use under adult supervision",
        "Keep away from face"
      ]
    }
  },
  "variants": [
    {
      "name": "Large Pack",
      "pieces": 20,
      "price": 159.99
    }
  ],
  "isAvailable": true
}
```

### PUT /api/products/:id (Supplier Only)

Update product. Request body same as POST but all fields optional.

### PUT /api/products/:id/stock (Supplier Only)

Update product stock levels.

**Request Body:**

```json
{
  "stock": {
    "available": 1500,
    "bundle": 25,
    "minOrder": 50,
    "maxOrder": 3000
  },
  "isAvailable": true
}
```

### PATCH /api/products/:id/price (Supplier Only)

Update product pricing.

**Request Body:**

```json
{
  "price": {
    "mrp": 109.99,
    "discounted": 99.99,
    "bulk": {
      "minimum": 1000,
      "price": 89.99
    }
  }
}
```

### DELETE /api/products/:id (Supplier Only)

Delete product. Products with active orders cannot be deleted.

### POST /api/products/:id/reviews (Customer Only)

Add product review. Only available for verified purchases.

**Request Body:**

```json
{
  "rating": 5,
  "comment": "Great product, fast burning and bright!",
  "orderId": "64f8a1b2c3d4e5f6a7b8c9d5" // Order ID of the purchase
}
```

---

## Order Endpoints

### POST /api/orders/compare (Customer Only)

Compare vendors for selected products.

**Headers:** `Authorization: Bearer <customer-token>`

**Request Body:**

```json
{
  "productIds": ["64f8a1b2c3d4e5f6a7b8c9d1", "64f8a1b2c3d4e5f6a7b8c9d2"]
}
```

**Response:**

```json
[
  {
    "product": {
      "id": "64f8a1b2c3d4e5f6a7b8c9d1",
      "name": "Sky Rocket",
      "category": "rockets",
      "originalMRP": 150,
      "sellingPrice": 120
    },
    "vendors": [
      {
        "supplierId": "64f8a1b2c3d4e5f6a7b8c9d2",
        "shopName": "Fireworks Paradise",
        "activeYears": 5,
        "brandsProvided": ["Standard", "Premium"],
        "price": 120,
        "contactNumber": "+919876543210"
      }
    ]
  }
]
```

### POST /api/orders (Customer Only)

Create a new order.

**Headers:** `Authorization: Bearer <customer-token>`

**Request Body:**

```json
{
  "selectedSupplier": "64f8a1b2c3d4e5f6a7b8c9d2",
  "items": [
    {
      "productId": "64f8a1b2c3d4e5f6a7b8c9d1",
      "quantity": 2
    }
  ],
  "customerDetails": {
    "name": "John Doe",
    "mobileNumber": "+919876543210",
    "whatsappNumber": "+919876543210",
    "email": "john@example.com",
    "district": "Chennai",
    "taluk": "T Nagar",
    "pickupPoint": "Central Mall"
  },
  "couponCode": "SAVE10"
}
```

**Response:**

```json
{
  "message": "Order placed successfully",
  "order": {
    "orderId": "ORD20250813001",
    "totalAmount": 240,
    "status": "pending"
  }
}
```

### GET /api/orders/my-orders (Customer Only)

Get customer's orders.

**Headers:** `Authorization: Bearer <customer-token>`

**Response:**

```json
[
  {
    "_id": "64f8a1b2c3d4e5f6a7b8c9d3",
    "orderId": "ORD20250813001",
    "customer": "64f8a1b2c3d4e5f6a7b8c9d0",
    "selectedSupplier": {
      "_id": "64f8a1b2c3d4e5f6a7b8c9d2",
      "supplierInfo": {
        "shopName": "Fireworks Paradise"
      }
    },
    "items": [...],
    "totalAmount": 240,
    "status": "confirmed",
    "createdAt": "2025-08-13T11:35:18.826Z"
  }
]
```

### GET /api/orders/supplier-orders (Supplier Only)

Get orders for a supplier.

**Headers:** `Authorization: Bearer <supplier-token>`

### GET /api/orders (Admin Only)

Get all orders with pagination and filtering.

**Headers:** `Authorization: Bearer <admin-token>`

**Query Parameters:**

- `page` (number): Page number
- `limit` (number): Items per page
- `status` (string): Filter by order status
- `supplier` (string): Filter by supplier ID

### GET /api/orders/:orderId

Get specific order details.

**Headers:** `Authorization: Bearer <token>`

### PATCH /api/orders/:orderId/status (Admin/Supplier Only)

Update order status.

**Headers:** `Authorization: Bearer <admin/supplier-token>`

**Request Body:**

```json
{
  "status": "confirmed"
}
```

---

## Admin Panel Endpoints

### GET /api/admin/dashboard

Get admin dashboard statistics.

**Headers:** `Authorization: Bearer <admin-token>`

**Response:**

```json
{
  "totalOrders": 150,
  "totalRevenue": 45000,
  "pendingOrders": 25,
  "totalSuppliers": 12,
  "totalCustomers": 89,
  "recentOrders": [...],
  "topProducts": [...]
}
```

### GET /api/admin/orders

Get all orders (same as /api/orders for admin).

### PATCH /api/admin/orders/:orderId/status

Update order status.

### GET /api/admin/suppliers

Get all suppliers.

**Response:**

```json
{
  "suppliers": [
    {
      "_id": "64f8a1b2c3d4e5f6a7b8c9d2",
      "username": "supplier1",
      "supplierInfo": {
        "shopName": "Fireworks Paradise",
        "contactNumber": "+919876543210",
        "location": "Chennai",
        "activeYears": 5,
        "productCategories": ["rockets", "sparklers"]
      },
      "accountInfo": {
        "firstName": "Supplier",
        "lastName": "One"
      }
    }
  ]
}
```

### POST /api/admin/suppliers

Register a new supplier.

**Request Body:**

```json
{
  "username": "new_supplier",
  "password": "password123",
  "supplierInfo": {
    "shopName": "New Fireworks Shop",
    "contactNumber": "+919876543211",
    "location": "Mumbai",
    "activeYears": 3,
    "productCategories": ["rockets", "fountains"]
  },
  "accountInfo": {
    "firstName": "New",
    "lastName": "Supplier",
    "mobileNumber": "+919876543211",
    "email": "supplier@example.com"
  }
}
```

### PUT /api/admin/suppliers/:supplierId

Update supplier information.

### GET /api/admin/products

Get all products (same as /api/products for admin).

### POST /api/admin/products

Add new product (same as /api/products POST).

### PUT /api/admin/products/:productId

Update product (same as /api/products PUT).

### DELETE /api/admin/products/:productId

Delete product (same as /api/products DELETE).

### GET /api/admin/coupons

Get all coupon codes.

**Response:**

```json
{
  "coupons": [
    {
      "_id": "64f8a1b2c3d4e5f6a7b8c9d4",
      "code": "SAVE10",
      "discountType": "percentage",
      "discountValue": 10,
      "minOrderAmount": 500,
      "maxDiscount": 100,
      "validFrom": "2025-08-01T00:00:00.000Z",
      "validUntil": "2025-12-31T23:59:59.000Z",
      "isActive": true,
      "usedCount": 5,
      "maxUsage": 100
    }
  ]
}
```

### POST /api/admin/coupons

Create a new coupon code.

**Request Body:**

```json
{
  "code": "SAVE20",
  "discountType": "percentage",
  "discountValue": 20,
  "minOrderAmount": 1000,
  "maxDiscount": 200,
  "validFrom": "2025-08-01T00:00:00.000Z",
  "validUntil": "2025-12-31T23:59:59.000Z",
  "maxUsage": 50
}
```

### PUT /api/admin/coupons/:couponId

Update coupon code.

### PATCH /api/admin/coupons/:couponId/toggle

Enable/disable coupon code.

**Request Body:**

```json
{
  "isActive": false
}
```

### GET /api/admin/contacts

Get all contact enquiries.

**Response:**

```json
{
  "contacts": [
    {
      "_id": "64f8a1b2c3d4e5f6a7b8c9d5",
      "name": "John Doe",
      "email": "john@example.com",
      "subject": "Product Inquiry",
      "message": "I want to know about your products",
      "status": "new",
      "createdAt": "2025-08-13T11:35:18.826Z"
    }
  ]
}
```

### PATCH /api/admin/contacts/:contactId/status

Update contact enquiry status.

**Request Body:**

```json
{
  "status": "replied"
}
```

### GET /api/admin/customers

Get all customers with their orders.

**Query Parameters:**

- `name` (string): Filter by customer name
- `mobile` (string): Filter by mobile number
- `product` (string): Filter by ordered product

### GET /api/admin/deliveries

Get all delivery assignments.

**Response:**

```json
{
  "deliveries": [
    {
      "_id": "64f8a1b2c3d4e5f6a7b8c9d6",
      "order": "64f8a1b2c3d4e5f6a7b8c9d3",
      "vehicle": {
        "vehicleName": "Truck 001",
        "vehicleNumber": "TN01AB1234",
        "driverContactNumber": "+919876543212",
        "cleanerContactNumber": "+919876543213"
      },
      "cartonCount": 5,
      "destination": "Chennai Central",
      "pickupPoint": "Central Mall",
      "status": "assigned",
      "assignedAt": "2025-08-13T11:35:18.826Z"
    }
  ]
}
```

### POST /api/admin/deliveries

Assign delivery to transporter.

**Request Body:**

```json
{
  "orderId": "64f8a1b2c3d4e5f6a7b8c9d3",
  "vehicleName": "Truck 001",
  "vehicleNumber": "TN01AB1234",
  "driverContactNumber": "+919876543212",
  "cleanerContactNumber": "+919876543213",
  "cartonCount": 5,
  "destination": "Chennai Central",
  "pickupPoint": "Central Mall"
}
```

### PATCH /api/admin/deliveries/:deliveryId/status

Update delivery status.

---

## Supplier Panel Endpoints

### GET /api/supplier/profile

Get supplier profile.

**Headers:** `Authorization: Bearer <supplier-token>`

**Response:**

```json
{
  "supplierInfo": {
    "shopName": "Fireworks Paradise",
    "contactNumber": "+919876543210",
    "location": "Chennai",
    "activeYears": 5,
    "productCategories": ["rockets", "sparklers"]
  },
  "accountInfo": {
    "firstName": "Supplier",
    "lastName": "One",
    "mobileNumber": "+919876543210",
    "email": "supplier@example.com"
  }
}
```

### PUT /api/supplier/profile

Update supplier profile.

**Request Body:**

```json
{
  "supplierInfo": {
    "shopName": "Updated Shop Name",
    "contactNumber": "+919876543211"
  }
}
```

### GET /api/supplier/products

Get products added by supplier.

### POST /api/supplier/products/:productId/price

Add/update product price (same as /api/products/:productId/supplier-price).

### PUT /api/supplier/products/:productId/price

Update product price.

### DELETE /api/supplier/products/:productId/price

Remove product price.

### GET /api/supplier/orders

Get orders for supplier (same as /api/orders/supplier-orders).

### GET /api/supplier/orders/:orderId

Get specific order details.

### PATCH /api/supplier/orders/:orderId/status

Update order status.

### GET /api/supplier/dashboard

Get supplier dashboard statistics.

**Response:**

```json
{
  "totalOrders": 25,
  "totalRevenue": 15000,
  "pendingOrders": 5,
  "totalProducts": 15,
  "recentOrders": [...]
}
```

---

## Transporter Panel Endpoints

### GET /api/transporter/profile

Get transporter profile.

**Headers:** `Authorization: Bearer <transporter-token>`

**Response:**

```json
{
  "transporterInfo": {
    "vehicleName": "Truck 001",
    "vehicleNumber": "TN01AB1234",
    "driverContactNumber": "+919876543212",
    "cleanerContactNumber": "+919876543213"
  }
}
```

### PUT /api/transporter/profile

Update transporter profile.

### GET /api/transporter/deliveries

Get assigned deliveries.

**Response:**

```json
{
  "deliveries": [
    {
      "_id": "64f8a1b2c3d4e5f6a7b8c9d6",
      "cartonCount": 5,
      "destination": "Chennai Central",
      "customerName": "John Doe",
      "customerContactNumber": "+919876543210",
      "pickupPoint": "Central Mall",
      "status": "assigned"
    }
  ]
}
```

### GET /api/transporter/deliveries/:deliveryId

Get specific delivery details.

### PATCH /api/transporter/deliveries/:deliveryId/status

Update delivery status.

**Request Body:**

```json
{
  "status": "in_transit"
}
```

### GET /api/transporter/dashboard

Get transporter dashboard.

**Response:**

```json
{
  "totalDeliveries": 10,
  "completedDeliveries": 7,
  "pendingDeliveries": 3,
  "recentDeliveries": [...]
}
```

---

## Contact Endpoints

### POST /api/contact

Submit contact form.

**Request Body:**

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "subject": "Product Inquiry",
  "message": "I want to know about your products and pricing."
}
```

**Response:**

```json
{
  "message": "Contact form submitted successfully"
}
```

---

## Account Management Endpoints

### GET /api/account/me

Get current user profile.

**Headers:** `Authorization: Bearer <token>`

**Response:**

```json
{
  "id": "64f8a1b2c3d4e5f6a7b8c9d0",
  "name": "John Doe",
  "email": "john@example.com",
  "phoneNumber": "+919876543210",
  "role": "customer",
  "isBlacklisted": false,
  "isFullyRegistered": true,
  "createdAt": "2025-08-13T11:35:18.826Z",
  "profile": {
    // Role-specific profile data
    // For Customer:
    "whatsappNumber": "+919876543210",
    "addresses": [...],
    "kycStatus": "verified",
    // OR for Supplier:
    "shopName": "Fireworks Shop",
    "shopAddress": "123 Main St",
    "activeYears": 5,
    "brandsProvided": ["Standard", "Premium"],
    // OR for Transporter:
    "vehicleName": "Truck 1",
    "vehicleNumber": "TN01AB1234",
    "driverContactNumber": "+919876543212"
  }
}
```

### PUT /api/account/me

Update user profile.

**Request Body (Common Fields):**

```json
{
  "name": "Updated Name",
  "email": "updated@example.com",
  "phoneNumber": "+919876543211"
}
```

**Additional Fields Based on Role:**

For Customer:

```json
{
  "customer": {
    "whatsappNumber": "+919876543211",
    "dateOfBirth": "1990-01-01",
    "addresses": [
      {
        "street": "123 Main Street",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "district": "Chennai",
        "taluk": "T Nagar",
        "pickupPoint": "Central Mall"
      }
    ]
  }
}
```

For Supplier:

```json
{
  "supplier": {
    "shopName": "Updated Shop Name",
    "shopAddress": "456 Market Street",
    "activeYears": 6,
    "brandsProvided": ["Standard", "Premium", "Deluxe"]
  }
}
```

For Transporter:

```json
{
  "transporter": {
    "vehicleName": "Updated Truck",
    "vehicleNumber": "TN01XY5678",
    "driverContactNumber": "+919876543213",
    "cleanerContactNumber": "+919876543214"
  }
}
```

### PUT /api/account/blacklist/:id (Admin Only)

Blacklist/unblacklist user.

**Request Body:**

```json
{
  "isBlacklisted": true,
  "reason": "Violation of terms" // Optional
}
```

### GET /api/account/users (Admin Only)

Get all users with filtering.

**Query Parameters:**

- `role` (string): Filter by user role
- `search` (string): Search in username or name
- `page` (number): Page number
- `limit` (number): Items per page

---

## Error Responses

### 400 Bad Request

```json
{
  "message": "Invalid request data",
  "errors": [
    {
      "field": "username",
      "message": "Username is required"
    }
  ]
}
```

### 401 Unauthorized

```json
{
  "message": "Access denied. No token provided."
}
```

### 403 Forbidden

```json
{
  "message": "Access denied. Insufficient permissions."
}
```

### 404 Not Found

```json
{
  "message": "Resource not found"
}
```

### 500 Internal Server Error

```json
{
  "message": "Server error",
  "error": "Error details"
}
```

---

## Role-Based Access Control

### Customer Role

- Can browse products
- Can compare vendors
- Can place orders
- Can view their own orders
- Can manage their profile

### Supplier Role

- Can manage their profile
- Can set product prices
- Can view their orders
- Can update order status
- Can view their dashboard

### Admin Role

- Full access to all endpoints
- Can manage users, products, orders
- Can create coupon codes
- Can manage suppliers and transporters
- Can view all statistics

### Transporter Role

- Can view assigned deliveries
- Can update delivery status
- Can manage their profile
- Limited data access (no pricing information)

---

## Testing the API

### Using cURL Examples

1. **Register a new customer:**

```bash
curl -X POST https://your-app-name.vercel.app/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testcustomer",
    "password": "password123",
    "role": "customer",
    "accountInfo": {
      "firstName": "Test",
      "lastName": "Customer",
      "mobileNumber": "+919876543210"
    }
  }'
```

2. **Login:**

```bash
curl -X POST https://your-app-name.vercel.app/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testcustomer",
    "password": "password123"
  }'
```

3. **Get products (with token):**

```bash
curl -X GET https://your-app-name.vercel.app/api/products \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### Using Postman

1. Import the collection
2. Set the base URL to `https://your-app-name.vercel.app`
3. Use the login endpoint to get a token
4. Set the token in the Authorization header for subsequent requests

---

## Environment Variables

### Development (.env file):

```env
MONGODB_URI=mongodb://localhost:27017/crackers_db
JWT_SECRET=your-super-secret-jwt-key
PORT=5000
NODE_ENV=development
MODE=development  # For development OTP features
```

### Production (Vercel Environment Variables):

```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/crackers_db?retryWrites=true&w=majority
JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters
NODE_ENV=production
FRONTEND_URL=https://your-frontend-domain.vercel.app
```

---

## Database Models

The API uses PostgreSQL with Prisma ORM and includes the following models:

### User Model

- Base model for all users

```prisma
model User {
  id                String    @id @default(uuid())
  name             String
  email            String?   @unique
  phoneNumber      String    @unique
  password         String
  role             Role      // customer, supplier, admin, transporter
  isBlacklisted    Boolean   @default(false)
  isFullyRegistered Boolean  @default(false)
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt

  // Role-specific profiles
  customer         Customer?
  supplier         Supplier?
  transporter      Transporter?

  // Relations
  ordersPlaced     Order[]        // Customer orders
  ordersReceived   Order[]        // Supplier orders
  deliveriesAssigned Delivery[]   // Transporter deliveries
  couponsCreated   Coupon[]
  otpCodes         OtpCode[]
}
```

### Customer Model

```prisma
model Customer {
  id              String    @id @default(uuid())
  userId          String    @unique
  dateOfBirth     DateTime?
  whatsappNumber  String?
  addresses       Json[]    // Array of delivery addresses
  aadhaarNumber   String?   @unique
  aadhaarLast4    String?
  kycStatus       String?   // unverified|pending|verified|rejected
  kycVerifiedAt   DateTime?
  cart            Cart[]
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}
```

### Supplier Model

```prisma
model Supplier {
  id              String    @id @default(uuid())
  userId          String    @unique
  shopName        String
  shopAddress     String
  activeYears     Int
  brandsProvided  String[]
  productPrices   SupplierPrice[]
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}
```

### Transporter Model

```prisma
model Transporter {
  id                   String    @id @default(uuid())
  userId               String    @unique
  vehicleName          String
  vehicleNumber        String    @unique
  driverContactNumber  String
  cleanerContactNumber String?
  createdAt           DateTime   @default(now())
  updatedAt           DateTime   @updatedAt
}
```

### Product and Pricing Models

```prisma
model Product {
  id           String    @id @default(uuid())
  name         String
  category     String
  description  String?
  originalMRP  Float
  sellingPrice Float?
  isActive     Boolean   @default(true)
  image        String?
  youtubeUrl   String?
  stock        Int       @default(0)

  supplierPrices SupplierPrice[]
  orderItems     OrderItem[]
  cartItems      Cart[]
}

model SupplierPrice {
  id          String   @id @default(uuid())
  productId   String
  supplierId  String
  price       Float
  isAvailable Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@unique([productId, supplierId])
}
```

### Order Models

```prisma
model Order {
  id                String    @id @default(uuid())
  orderCode        String    @unique
  customerUserId   String
  supplierUserId   String
  customerName     String
  customerMobile   String
  customerWhatsapp String?
  customerEmail    String?
  deliveryAddress  String
  subtotal        Float
  discount        Float     @default(0)
  couponCode      String?
  totalAmount     Float
  status          OrderStatus
  paymentStatus   PaymentStatus
  items           OrderItem[]
  delivery        Delivery?
}

model OrderItem {
  id          String   @id @default(uuid())
  orderId     String
  productId   String
  quantity    Int
  price       Float
}
```

### Cart Model

```prisma
model Cart {
  id          String   @id @default(uuid())
  customerId  String
  productId   String
  quantity    Int      @default(1)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@unique([customerId, productId])
}
```

### Other Models

```prisma
model OtpCode {
  id           String    @id @default(cuid())
  userId       String
  channel      String    // email or phone
  destination  String
  codeHash     String
  expiresAt    DateTime
  consumedAt   DateTime?
  attemptCount Int       @default(0)
}

model Coupon {
  id             String    @id @default(uuid())
  code           String    @unique
  discountType   CouponDiscountType
  discountValue  Float
  minOrderAmount Float     @default(0)
  maxDiscount    Float?
  startDate      DateTime
  endDate        DateTime
  isActive       Boolean   @default(true)
  usageLimit     Int       @default(-1)
  usedCount      Int       @default(0)
}

model Contact {
  id          String    @id @default(uuid())
  name        String
  email       String
  subject     String
  message     String
  status      ContactStatus @default(new)
  isResolved  Boolean      @default(false)
  adminNotes  String?
  repliedAt   DateTime?
}

model Delivery {
  id                   String    @id @default(uuid())
  orderId             String    @unique
  numberOfCartons     Int
  destination         String
  pickupPoint         String
  customerName        String
  customerContactNumber String
  status              DeliveryStatus @default(assigned)
  transporterUserId   String?
  assignedDate        DateTime  @default(now())
  deliveryDate        DateTime?
}

---

## Deployment Information

### Vercel Deployment

This API is configured for deployment on Vercel. See `VERCEL_DEPLOYMENT.md` for detailed deployment instructions.

### Key Configuration Files:

- `vercel.json` - Vercel deployment configuration
- `package.json` - Updated with Vercel scripts and Node.js engine requirements
- `index.js` - Enhanced with Vercel-compatible settings

### Production Features:

- Rate limiting (100 requests per 15 minutes per IP)
- Security headers with Helmet
- CORS configuration for production domains
- Graceful shutdown handling
- Environment-based error responses
- MongoDB Atlas integration ready

### Monitoring:

- Health check endpoint: `/health`
- API information endpoint: `/`
- Comprehensive error logging
- Request/response monitoring

---

This documentation covers all the endpoints available in your Crackers E-commerce Backend API. Each endpoint includes request/response examples and proper authentication requirements. The API is production-ready and optimized for Vercel deployment.
```
