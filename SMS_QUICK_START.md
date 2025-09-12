# SMS Confirmation Quick Start Guide

## 🚀 Quick Setup

1. **Set Environment Variable**

   ```bash
   # Add to your .env file
   VERIFYNOW_AUTH_TOKEN=your_actual_token_here
   ```

2. **Test SMS Functionality**

   ```bash
   # Simple test
   npm run test:sms

   # Comprehensive test suite
   npm run test:sms-suite
   ```

## 📱 API Endpoints

### Customer Test SMS

```bash
POST /api/customer/orders/test-sms
Authorization: Bearer {customer-token}

{
  "customerName": "John Doe",
  "orderId": "ORD123",
  "paymentMode": "COD",
  "dropoffPoint": "Main Market",
  "mobileNumber": "9999999999"
}
```

### Admin Test SMS

```bash
POST /api/admin/dashboard/test-sms
Authorization: Bearer {admin-token}

{
  "mobileNumber": "9999999999",
  "message": "Your custom message here",
  "messageType": "PROMOTIONAL"
}
```

## 🔄 Automatic Integration

SMS confirmation is automatically sent when customers place orders via:

```bash
POST /api/customer/cart/checkout
```

## 📋 SMS Message Format

**Order Confirmation:**

```
Dear {name}, your order {orderID} has been successfully placed! Payment: {payment}. Pickup: {location}. Expected delivery: 4-5 days. Thank you! - CrackerCraze
```

**Example:**

```
Dear John Doe, your order ORD12345678 has been successfully placed! Payment: COD. Pickup: Main Market Pickup Point. Expected delivery: 4-5 days. Thank you! - CrackerCraze
```

## 🛠 Testing Without Orders

1. **Update test mobile number** in `test-sms-confirmation.js`
2. **Run simple test:**

   ```bash
   node test-sms-confirmation.js
   ```

3. **Use API endpoints** with valid tokens

## ⚙ Configuration

- **Sender ID:** `CRKCRZ`
- **Message Type:** `TRANSACTION` (order confirmations)
- **Country Code:** `91` (India)
- **Provider:** VerifyNow API

## 🔍 Troubleshooting

1. **No SMS received?**

   - Check `VERIFYNOW_AUTH_TOKEN` is set
   - Verify mobile number format
   - Check API response in logs

2. **Order fails?**

   - SMS errors don't break order placement
   - Check order creation separately

3. **Test endpoints not working?**
   - Ensure proper authentication
   - Verify all required fields

## 📚 Documentation

See `docs/SMS_CONFIRMATION_FEATURE.md` for complete documentation.
