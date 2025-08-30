# Transporter Delivery Status Update

## Payment Mode Updates on Delivery

When marking a delivery as "delivered", transporters can now specify the actual payment mode used by the customer:

- If a customer chose COD but decided to pay with UPI at delivery time, you can update this.
- If a customer chose UPI but couldn't complete the payment and paid with cash instead, you can update this.

### How to Use

When updating a delivery status to "delivered", you can include the payment mode in your request:

```json
{
  "status": "delivered",
  "paymentMode": "COD" // or "UPI"
}
```

This will:

1. Update the delivery status to "delivered"
2. Set the payment status to "paid"
3. Update the payment mode to the specified value (COD or UPI)

If no payment mode is provided, the system will keep the originally selected payment mode.

### Important Notes

- Payment mode updates are only processed when setting status to "delivered"
- Only "COD" and "UPI" are valid payment modes
- Updating the payment mode also marks the payment status as "paid"
