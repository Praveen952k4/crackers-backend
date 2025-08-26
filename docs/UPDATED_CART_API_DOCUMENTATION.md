# Cart API Endpoints Documentation (Updated)

## Base URL

All endpoints are relative to the base API URL.

## Authentication

All cart endpoints require customer authentication using JWT token:

```
Authorization: Bearer <token>
```

## Cart Structure

The cart system now uses a two-table structure:

- `Cart`: Stores cart-level information like selected supplier, coupon, dropoff point and totals
- `CartItem`: Stores individual items in the cart

## Endpoints

### GET /api/cart

Get customer's cart with all items and metadata.

**Authentication Required:** Yes (Customer Only)

**Response:**

```json
{
  "cart": {
    "id": "64f8a1b2c3d4e5f6a7b8c9d0",
    "customerId": "64f8a1b2c3d4e5f6a7b8c9d1",
    "selectedSupplierId": "64f8a1b2c3d4e5f6a7b8c9d3",
    "dropoffPointId": "64f8a1b2c3d4e5f6a7b8c9d4",
    "couponCode": "WELCOME10",
    "subtotal": 499.95,
    "discount": 49.99,
    "totalAmount": 449.96,
    "createdAt": "2025-08-13T11:35:18.826Z",
    "updatedAt": "2025-08-13T11:45:28.526Z",
    "items": [
      {
        "id": "64f8a1b2c3d4e5f6a7b8c9d5",
        "quantity": 2,
        "price": 99.99,
        "createdAt": "2025-08-13T11:35:18.826Z",
        "product": {
          "id": "64f8a1b2c3d4e5f6a7b8c9d2",
          "name": "Premium Sparklers",
          "description": "Long-lasting sparklers",
          "productCategory": {
            "id": "64f8a1b2c3d4e5f6a7b8c9d6",
            "name": "Sparklers",
            "image": "sparklers.jpg"
          },
          "image": "premium-sparklers.jpg",
          "originalMRP": 129.99,
          "isActive": true,
          "stock": 100,
          "supplierPrices": [
            {
              "price": 99.99,
              "isAvailable": true,
              "supplier": {
                "id": "64f8a1b2c3d4e5f6a7b8c9d7",
                "shopName": "Fireworks Paradise",
                "activeYears": 5,
                "brandsProvided": ["Standard", "Premium"]
              }
            }
          ]
        }
      }
    ],
    "selectedSupplier": {
      "id": "64f8a1b2c3d4e5f6a7b8c9d3",
      "name": "Supplier Name",
      "supplier": {
        "shopName": "Fireworks Paradise",
        "shopAddress": "123 Main St, City",
        "activeYears": 5,
        "brandsProvided": ["Standard", "Premium"],
        "rating": 4.8
      }
    },
    "dropoffPoint": {
      "id": "64f8a1b2c3d4e5f6a7b8c9d4",
      "name": "Central Pickup Location",
      "address": "456 Center St, City",
      "city": "Mumbai",
      "state": "Maharashtra",
      "pincode": "400001",
      "contactNumber": "9876543210",
      "status": "active"
    }
  }
}
```

**Error Responses:**

- `404`: Customer profile not found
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

**Response:**

```json
{
  "message": "Item added to cart"
}
```

**Error Responses:**

- `400`: Invalid productId or quantity
- `404`: Customer profile not found
- `404`: Product not found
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

### POST /api/cart/select-supplier

Select a supplier for the cart and calculate prices.

**Authentication Required:** Yes (Customer Only)

**Request Body:**

```json
{
  "supplierId": "64f8a1b2c3d4e5f6a7b8c9d3"
}
```

**Response:**

```json
{
  "message": "Supplier selected successfully",
  "cart": {
    // Full cart object with updated totals
  }
}
```

**Error Responses:**

- `400`: Supplier ID is required
- `400`: Cart is empty
- `400`: Selected supplier cannot provide all products in your cart
- `404`: Customer profile not found
- `404`: Supplier not found
- `500`: Server error

### POST /api/cart/set-dropoff

Set a dropoff point for the cart.

**Authentication Required:** Yes (Customer Only)

**Request Body:**

```json
{
  "dropoffPointId": "64f8a1b2c3d4e5f6a7b8c9d4"
}
```

**Response:**

```json
{
  "message": "Dropoff point set successfully",
  "dropoffPoint": {
    // Full dropoff point object
  }
}
```

**Error Responses:**

- `400`: Dropoff point ID is required
- `404`: Customer profile not found
- `404`: Dropoff point not found or inactive
- `500`: Server error

### POST /api/cart/apply-coupon

Apply a coupon to the cart.

**Authentication Required:** Yes (Customer Only)

**Request Body:**

```json
{
  "couponCode": "WELCOME10"
}
```

**Response:**

```json
{
  "message": "Coupon applied successfully",
  "discount": 49.99,
  "totalAmount": 449.96
}
```

**Error Responses:**

- `400`: Coupon code is required
- `400`: Invalid or expired coupon
- `400`: Cart is empty
- `400`: Please select a supplier first
- `400`: Minimum order amount of X required for this coupon
- `404`: Customer profile not found
- `500`: Server error

### DELETE /api/cart/remove-coupon

Remove a coupon from the cart.

**Authentication Required:** Yes (Customer Only)

**Response:**

```json
{
  "message": "Coupon removed successfully",
  "totalAmount": 499.95
}
```

**Error Responses:**

- `404`: Customer profile not found
- `404`: Cart not found
- `500`: Server error

### GET /api/cart/available-suppliers

Get a list of suppliers who can provide all products in the cart.

**Authentication Required:** Yes (Customer Only)

**Response:**

```json
{
  "availableSuppliers": [
    {
      "id": "64f8a1b2c3d4e5f6a7b8c9d3",
      "name": "Supplier Name",
      "shopName": "Fireworks Paradise",
      "rating": 4.8,
      "totalPrice": 499.95,
      "products": [
        {
          "id": "64f8a1b2c3d4e5f6a7b8c9d2",
          "name": "Premium Sparklers",
          "price": 99.99
        }
      ]
    }
  ]
}
```

**Error Responses:**

- `400`: Cart is empty
- `404`: Customer profile not found
- `500`: Server error

### POST /api/cart/checkout

Create an order from the cart.

**Authentication Required:** Yes (Customer Only)

**Request Body:**

```json
{
  "customerName": "John Doe",
  "customerMobile": "9876543210",
  "customerWhatsapp": "9876543210", // Optional
  "customerEmail": "john@example.com", // Optional
  "deliveryAddress": "789 Residential Blvd, City", // Required for home delivery
  "notes": "Please deliver in the evening" // Optional
}
```

**Response:**

```json
{
  "message": "Order placed successfully",
  "orderId": "64f8a1b2c3d4e5f6a7b8c9d8",
  "orderCode": "ORD202508261234"
}
```

**Error Responses:**

- `400`: Customer name and mobile are required
- `400`: Cart is empty
- `400`: Please select a supplier first
- `400`: Cart total not calculated
- `404`: Customer profile not found
- `500`: Server error

## Checkout Flow

1. Add products to cart with `/api/cart/add`
2. View available suppliers with `/api/cart/available-suppliers`
3. Select a supplier with `/api/cart/select-supplier`
4. Set a dropoff point (optional) with `/api/cart/set-dropoff`
5. Apply a coupon (optional) with `/api/cart/apply-coupon`
6. Complete checkout with `/api/cart/checkout`
