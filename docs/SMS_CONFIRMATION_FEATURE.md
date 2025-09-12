# SMS Confirmation Feature Documentation

## Overview

This feature implements SMS confirmation for order placement using the VerifyNow API. When a customer places an order, they automatically receive an SMS confirmation with order details.

## Features

1. **Automatic SMS Confirmation**: Sends SMS when order is placed successfully
2. **Custom Message Format**: Includes customer name, order ID, payment mode, dropoff point, and delivery timeline
3. **Test Endpoint**: Allows testing SMS functionality without placing actual orders
4. **Error Handling**: Graceful error handling that doesn't break order placement

## Implementation Details

### SMS Message Format

```
Dear {customerName}, your order {orderId} has been successfully placed! Payment: {paymentMode}. Pickup: {dropoffPoint}. Expected delivery: 4-5 days. Thank you! - CrackerCraze
```

**Example:**

```
Dear John Doe, your order ORD12345678 has been successfully placed! Payment: COD. Pickup: Main Market Pickup Point. Expected delivery: 4-5 days. Thank you! - CrackerCraze
```

### Configuration

- **Sender ID**: `CRKCRZ`
- **Message Type**: `TRANSACTION` (for order confirmations)
- **Country Code**: `91` (India - configurable)

## API Endpoints

### 1. Order Checkout with SMS Confirmation

**Endpoint**: `POST /api/customer/cart/checkout`

This existing endpoint now includes SMS confirmation functionality. The response includes SMS status:

```json
{
  "message": "Order placed successfully",
  "orderId": "order-uuid",
  "orderCode": "ORD12345678",
  "smsConfirmation": {
    "success": true,
    "message": "Order confirmation SMS sent successfully",
    "data": {
      "verificationId": "1234",
      "mobileNumber": "9999999999",
      "transactionId": "uuid"
    }
  }
}
```

### 2. Test SMS Endpoint

**Endpoint**: `POST /api/customer/orders/test-sms`

**Headers:**

```
Authorization: Bearer {token}
Content-Type: application/json
```

**Request Body:**

```json
{
  "customerName": "John Doe",
  "orderId": "ORD12345678",
  "paymentMode": "COD",
  "dropoffPoint": "Main Market Pickup Point",
  "mobileNumber": "9999999999",
  "countryCode": "91"
}
```

**Response:**

```json
{
  "message": "Test SMS sent successfully",
  "smsResult": {
    "success": true,
    "message": "Order confirmation SMS sent successfully",
    "data": {
      "verificationId": "1234",
      "mobileNumber": "9999999999",
      "transactionId": "uuid"
    }
  }
}
```

## Usage Examples

### 1. Testing SMS without Order

```bash
curl -X POST http://localhost:3000/api/customer/orders/test-sms \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "John Doe",
    "orderId": "TEST123",
    "paymentMode": "UPI",
    "dropoffPoint": "Test Pickup Point",
    "mobileNumber": "9999999999"
  }'
```

### 2. Regular Order Checkout

```bash
curl -X POST http://localhost:3000/api/customer/cart/checkout \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "paymentMode": "COD",
    "customerName": "John Doe",
    "notes": "Please handle with care"
  }'
```

## Testing

### 1. Using the Test Script

```bash
node test-sms-confirmation.js
```

### 2. Using the Test Endpoint

Use the `/api/customer/orders/test-sms` endpoint with valid authentication to test SMS functionality.

### 3. End-to-End Testing

1. Add items to cart
2. Select supplier and dropoff point
3. Complete checkout
4. Verify SMS is received

## Environment Variables

Ensure the following environment variable is set:

```bash
VERIFYNOW_AUTH_TOKEN=your_verifynow_auth_token
```

## Error Handling

- **SMS Failure**: Order placement continues even if SMS fails
- **Invalid Phone Number**: Logs error but doesn't block order
- **API Timeout**: Falls back gracefully
- **Missing Token**: Logs error and skips SMS

## Supported Payment Modes

- `COD` - Cash on Delivery
- `UPI` - UPI Payment

## SMS Service Details

- **Provider**: VerifyNow (Message Central)
- **API Version**: v3
- **Sender ID**: CRKCRZ
- **Message Type**: TRANSACTION (for order confirmations)
- **Character Limit**: SMS messages are automatically truncated if too long

## File Structure

```
utils/
├── verifynow.js                 # SMS functionality
routes/
├── customer/
│   ├── orders.js               # Test SMS endpoint
│   └── cart.js                 # Checkout with SMS
test-sms-confirmation.js        # Test script
```

## Functions Added

### verifynow.js

1. `sendSmsConfirmation()` - Generic SMS sending function
2. `sendOrderConfirmationSms()` - Specific order confirmation SMS

### cart.js

- Added SMS confirmation to checkout process

### orders.js

- Added test SMS endpoint

## Security Considerations

1. **Authentication Required**: All endpoints require valid customer authentication
2. **Rate Limiting**: Consider implementing rate limiting for SMS endpoints
3. **Phone Number Validation**: Validate phone numbers before sending SMS
4. **Token Security**: Store VerifyNow token securely in environment variables

## Troubleshooting

### Common Issues

1. **SMS Not Received**

   - Check VERIFYNOW_AUTH_TOKEN is set
   - Verify phone number format
   - Check VerifyNow API status

2. **Order Placement Failed**

   - SMS errors don't affect order placement
   - Check order creation logs separately

3. **Test Endpoint Not Working**
   - Ensure customer authentication
   - Verify all required fields in request body

### Logs

Check console logs for:

- SMS sending attempts
- API responses
- Error messages

## Future Enhancements

1. **WhatsApp Integration**: Add WhatsApp message support
2. **SMS Templates**: Multiple message templates for different scenarios
3. **Delivery Updates**: SMS notifications for order status changes
4. **Custom Messages**: Allow custom messages from admin panel
5. **Multi-language Support**: SMS messages in different languages
