# Cart API Endpoints Documentation

## Base URL

All endpoints are relative to the base API URL.

## Authentication

All cart endpoints require customer authentication using JWT token:

```
Authorization: Bearer <token>
```

## Endpoints

### GET /api/cart

Get all items in the customer's cart.

**Authentication Required:** Yes (Customer Only)

**Response:**

```json
[
  {
    "id": "64f8a1b2c3d4e5f6a7b8c9d0", // This is the cartItemId needed for removal
    "quantity": 2,
    "createdAt": "2025-08-13T11:35:18.826Z",
    "product": {
      "id": "64f8a1b2c3d4e5f6a7b8c9d2",
      "name": "Premium Sparklers",
      "description": "Long-lasting sparklers",
      "category": "sparklers",
      "images": [
        {
          "url": "https://example.com/image1.jpg",
          "alt": "Product front view"
        }
      ],
      "supplierPrices": [
        {
          "price": 99.99,
          "isAvailable": true,
          "supplier": {
            "shopName": "Fireworks Paradise",
            "activeYears": 5,
            "brandsProvided": ["Standard", "Premium"]
          }
        }
      ]
    }
  }
]
```

**Error Responses:**

- `404`: Customer profile not found
- `500`: Server error

### DELETE /api/cart/remove/:cartItemId

Remove an item from the cart.

**Authentication Required:** Yes (Customer Only)

**Parameters:**

- `cartItemId`: ID of the cart item to remove (from URL)

**Response:**

```json
{
  "message": "Item removed from cart"
}
```

**Error Responses:**

- `404`: Customer profile not found
- `404`: Cart item not found
- `500`: Server error

### POST /api/cart/add

Add an item to the cart.

**Authentication Required:** Yes (Customer Only)

**Request Body:**

```json
{
  "productId": "64f8a1b2c3d4e5f6a7b8c9d2",
  "quantity": 2
}
```

**Required Fields:**

- `productId`: ID of the product to add
- `quantity`: Number of items to add (must be positive)

**Response:**

```json
{
  "message": "Item added to cart"
}
```

**Error Responses:**

- `400`: Invalid productId or quantity
- `404`: Customer profile not found
- `400`: Product not found
- `500`: Server error

### POST /api/cart/checkout

Create an order from the cart items.

**Authentication Required:** Yes (Customer Only)

**Request Body:**

```json
{
  "selectedSupplier": "64f8a1b2c3d4e5f6a7b8c9d3",
  "couponCode": "SAVE10" // Optional
}
```

**Required Fields:**

- `selectedSupplier`: ID of the supplier to order from

**Optional Fields:**

- `couponCode`: Discount coupon code to apply

**Response:**

```json
{
  "message": "Order placed successfully",
  "order": {
    "orderCode": "ORD250823XXXX",
    "customerUserId": "64f8a1b2c3d4e5f6a7b8c9d0",
    "selectedSupplierUserId": "64f8a1b2c3d4e5f6a7b8c9d3",
    "subtotal": 199.98,
    "discount": 20.0,
    "couponCode": "SAVE10",
    "totalAmount": 179.98,
    "items": [
      {
        "productId": "64f8a1b2c3d4e5f6a7b8c9d2",
        "quantity": 2,
        "price": 99.99,
        "supplierUserId": "64f8a1b2c3d4e5f6a7b8c9d3"
      }
    ]
  }
}
```

**Error Responses:**

- `400`: Supplier is required
- `400`: Invalid supplier selected
- `400`: Cart is empty
- `400`: Product not available from selected supplier
- `500`: Server error

## Special Features

### Cart Management

- Automatically updates quantity if product already exists in cart
- Stores items with timestamps for order tracking

### Checkout Process

1. Validates supplier availability
2. Checks product availability and pricing
3. Applies coupon discounts if valid:
   - Supports both fixed and percentage discounts
   - Respects usage limits and validity dates
   - Enforces maximum discount caps
4. Generates unique order codes (format: ORD[YY][MM][DD][XXXX])
5. Uses transactions to ensure data consistency:
   - Creates order and order items
   - Updates coupon usage count
   - Clears cart after successful order
6. Handles concurrent checkouts safely with retry mechanism for order code generation
