# Supplier Order Packing Feature Documentation

## Overview

This feature allows suppliers to mark an order as "packed" and specify the number of cartons needed for the order. This information will be used by transportation agents to better prepare for pickup and delivery.

## How It Works

1. When a supplier has processed and packed an order, they can use the new "Pack Order" endpoint to:

   - Specify the number of cartons containing the ordered products
   - Automatically change the order status to "packed"
   - Create or update the delivery record with this carton information

2. This endpoint creates a delivery record if one doesn't exist, with the following information:

   - Number of cartons
   - Customer details from the order
   - Destination address from the order
   - Dropoff point details (if applicable)
   - Initial delivery status as "assigned"

3. If a delivery record already exists, the endpoint updates it with the number of cartons.

## API Endpoint Details

### Mark Order as Packed

- **Endpoint**: `PATCH /supplier/orders/:orderId/pack`
- **Authorization**: Requires supplier authentication
- **Request Body**:
  ```json
  {
    "numberOfCartons": 3 // Number of cartons for the order
  }
  ```
- **Response**:
  ```json
  {
    "message": "Order marked as packed successfully with specified number of cartons",
    "order": {
      "id": "order-uuid",
      "status": "packed",
      "customerName": "John Doe",
      "items": [
        {
          "product": {
            "name": "Product Name",
            "image": "product-image-url"
          },
          "quantity": 2
        }
      ],
      "customer": {
        "name": "John Doe",
        "email": "john@example.com"
      },
      "dropoffPoint": {
        "name": "Local Store",
        "address": "123 Main St"
      }
    },
    "delivery": {
      "id": "delivery-uuid",
      "numberOfCartons": 3,
      "status": "assigned",
      "customerName": "John Doe",
      "customerContactNumber": "1234567890"
    }
  }
  ```

## Frontend Implementation Guidance

1. Add a new button or action in the order details page for suppliers labeled "Mark as Packed"
2. When clicked, show a form/modal to enter the number of cartons
3. Submit the form to the pack endpoint
4. Update the UI to reflect the new order status and show the packaging information

### Sample UI Flow

1. Supplier views order details
2. For orders in "confirmed" status, display a "Mark as Packed" button
3. When clicked, show a modal with:
   - Order summary (customer, items, total)
   - Input field for number of cartons
   - Submit button
4. After submission, update the order status to "packed" and display:
   - The number of cartons
   - A "Ready for Pickup" indicator
   - Details for the transport agent

### Error Handling

The UI should validate that:

- The number of cartons is a positive integer
- The order is in a valid state for packing (confirmed but not yet packed/dispatched)
- Display appropriate error messages if validation fails

## Benefits

- Transporters will know exactly how many cartons to expect during pickup
- Improves logistics planning and efficiency
- Enhances the order tracking process with more detailed information
- Streamlines the supplier-to-transporter handoff process
