# Admin Settings API Documentation

The Admin Settings system allows administrators to manage website configuration values through a database-driven approach instead of hardcoded values or environment variables.

## Features

- ✅ Database-driven configuration management
- ✅ Caching for performance optimization
- ✅ Type validation (string, number, boolean)
- ✅ Bulk operations support
- ✅ Audit trail (created/updated by tracking)
- ✅ Soft deletion (deactivation)
- ✅ Default value fallbacks

## Default Settings

The system comes with these predefined settings:

| Setting Key          | Default Value | Type   | Description                              |
| -------------------- | ------------- | ------ | ---------------------------------------- |
| `DELIVERY_CHARGE`    | 300           | number | Standard delivery charge for all orders  |
| `MINIMUM_CART_VALUE` | 100           | number | Minimum cart value required for checkout |
| `WEBSITE_NAME`       | CrackersCraze | string | Website display name                     |
| `CURRENCY_SYMBOL`    | ₹             | string | Currency symbol for pricing display      |

## API Endpoints

### Base URL: `/api/admin/settings`

All endpoints require admin authentication.

### 1. Get All Settings

```http
GET /api/admin/settings
```

**Response:**

```json
{
  "message": "Settings retrieved successfully",
  "settings": [
    {
      "id": "uuid",
      "settingKey": "DELIVERY_CHARGE",
      "settingValue": "300",
      "description": "Standard delivery charge for all orders",
      "dataType": "number",
      "isActive": true,
      "createdAt": "2025-09-13T...",
      "updatedAt": "2025-09-13T...",
      "createdBy": "admin-user-id",
      "updatedBy": null
    }
  ]
}
```

### 2. Get Specific Setting

```http
GET /api/admin/settings/{settingKey}
```

**Parameters:**

- `settingKey` (path): The setting key (case-insensitive)

**Example:**

```http
GET /api/admin/settings/delivery_charge
```

### 3. Initialize Default Settings

```http
POST /api/admin/settings/initialize
```

Creates all default settings if they don't exist. Useful for first-time setup.

### 4. Create/Update Setting

```http
POST /api/admin/settings
```

**Request Body:**

```json
{
  "settingKey": "DELIVERY_CHARGE",
  "settingValue": "350",
  "description": "Updated delivery charge",
  "dataType": "number"
}
```

**Fields:**

- `settingKey` (required): Setting identifier (will be converted to uppercase)
- `settingValue` (required): The setting value (stored as string)
- `description` (optional): Human-readable description
- `dataType` (optional): One of "string", "number", "boolean" (default: "string")

### 5. Update Specific Setting

```http
PUT /api/admin/settings/{settingKey}
```

**Request Body:**

```json
{
  "settingValue": "400",
  "description": "Updated description",
  "dataType": "number"
}
```

### 6. Delete/Deactivate Setting

```http
DELETE /api/admin/settings/{settingKey}
```

Soft deletes the setting by setting `isActive` to false.

### 7. Bulk Update Settings

```http
POST /api/admin/settings/bulk-update
```

**Request Body:**

```json
{
  "settings": [
    {
      "settingKey": "DELIVERY_CHARGE",
      "settingValue": "350",
      "description": "Updated delivery charge"
    },
    {
      "settingKey": "MINIMUM_CART_VALUE",
      "settingValue": "150",
      "description": "Updated minimum cart value"
    }
  ]
}
```

## Usage in Code

### Import the utility functions:

```javascript
const {
  getAdminSetting,
  getDeliveryCharge,
  getMinimumCartValue,
} = require("../utils/adminSettings");
```

### Get a specific setting:

```javascript
// Get with default fallback
const deliveryCharge = await getAdminSetting("DELIVERY_CHARGE", 300);

// Get multiple settings
const settings = await getAdminSettings([
  "DELIVERY_CHARGE",
  "MINIMUM_CART_VALUE",
]);
```

### Use predefined helpers:

```javascript
// Get delivery charge
const deliveryCharge = await getDeliveryCharge();

// Get minimum cart value
const minimumCartValue = await getMinimumCartValue();
```

### Update a setting programmatically:

```javascript
const { updateAdminSetting } = require("../utils/adminSettings");

await updateAdminSetting("DELIVERY_CHARGE", 350, userId);
```

## Data Types

Settings support three data types:

### String (default)

Stored and returned as-is.

### Number

- Validates that the value is a valid number
- Automatically converts to `float` when retrieved
- Example: `"300"` → `300`

### Boolean

- Accepts only "true" or "false" (case-insensitive)
- Automatically converts to `boolean` when retrieved
- Example: `"true"` → `true`

## Caching

The system implements intelligent caching:

- **Cache Duration**: 5 minutes
- **Cache Invalidation**: Automatic after updates
- **Performance**: Avoids database queries for frequently accessed settings

## Error Handling

All functions include proper error handling with fallbacks:

- Database connection issues → fallback to default values
- Missing settings → return provided default or null
- Invalid data types → validation errors with clear messages

## Implementation Notes

### Minimum Cart Value Validation

The minimum cart value is now enforced during checkout:

```javascript
// In checkout endpoint
const minimumCartValue = await getMinimumCartValue();
if (cart.subtotal < minimumCartValue) {
  return res.status(400).json({
    message: `Minimum cart value of ₹${minimumCartValue} required for checkout. Current cart value: ₹${cart.subtotal}`,
  });
}
```

### Delivery Charge Integration

Delivery charges are now fetched from admin settings instead of environment variables:

```javascript
// Old way (environment variable)
const deliveryCharge = parseFloat(process.env.DELIVERY_CHARGE) || 300;

// New way (admin settings with fallback)
const deliveryCharge = await getDeliveryCharge();
```

## Security

- All endpoints require admin authentication
- Input validation on all setting values
- Audit trail with user tracking
- Soft deletion prevents accidental data loss

## Migration from Environment Variables

To migrate from environment variables to admin settings:

1. Initialize default settings: `POST /api/admin/settings/initialize`
2. Update settings via API as needed
3. Remove environment variables from `.env` file
4. Code automatically falls back to environment variables if database is unavailable
