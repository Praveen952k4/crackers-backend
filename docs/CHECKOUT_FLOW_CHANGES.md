# Checkout Flow Changes

This document explains the changes made to the checkout flow in the application.

## Previous Flow

Previously, the checkout process was handled in the `orders.js` route:

- The `/api/customer/orders/checkout` endpoint received supplier selection, coupon code, and dropoff point
- It calculated prices, validated data, and created an order
- The cart was emptied after order creation

## New Flow

The checkout process has been moved to the `cart.js` route as part of the cart refactoring:

1. **Cart Management**:

   - Add products to cart with `/api/customer/cart/add`
   - Remove products with `/api/customer/cart/remove/:cartItemId`

2. **Checkout Process**:

   - View available suppliers with `/api/customer/cart/available-suppliers`
   - Select a supplier with `/api/customer/cart/select-supplier`
   - Set a dropoff point with `/api/customer/cart/set-dropoff`
   - Apply a coupon (optional) with `/api/customer/cart/apply-coupon`
   - Complete checkout with `/api/customer/cart/checkout`

3. **Order Viewing**:
   - View all orders with `/api/customer/orders`
   - View order details with `/api/customer/orders/:orderId`

## Benefits of the New Flow

1. **Better Separation of Concerns**:

   - Cart operations are contained in the cart routes
   - Order viewing is contained in the order routes

2. **More Interactive Checkout Process**:

   - Customers can see prices update when selecting a supplier
   - Customers can apply/remove coupons and see the discount immediately
   - The process is more step-by-step and interactive

3. **Improved Data Model**:
   - Cart now has a dedicated structure with cart-level metadata
   - Cart items are tracked separately, matching the order/order items pattern

## API Changes

1. **Removed Endpoints**:

   - `/api/customer/orders/checkout` (redirects to `/api/customer/cart/checkout`)
   - `/api/customer/orders/compare-vendors` (replaced by `/api/customer/cart/available-suppliers`)

2. **New Endpoints in Cart API**:

   - `/api/customer/cart/available-suppliers`
   - `/api/customer/cart/select-supplier`
   - `/api/customer/cart/set-dropoff`
   - `/api/customer/cart/apply-coupon`
   - `/api/customer/cart/remove-coupon`
   - `/api/customer/cart/checkout`

3. **Backward Compatibility**:
   - The `/api/customer/orders/checkout` endpoint now redirects to the new cart checkout endpoint
   - This ensures existing frontend integrations continue to work
