# Invoice Download API Documentation

## Overview

The invoice download feature allows customers, suppliers, and admins to download PDF invoices for orders. The PDF is generated using a professional template with company branding and complete order details.

## Endpoints

### 1. Customer Invoice Download

**GET** `/api/customer/orders/:orderId/invoice`

Downloads invoice PDF for the customer's own orders.

**Authentication Required:** Yes (Customer only)

**Parameters:**

- `orderId` (string, required) - The unique order ID

**Response:**

- Content-Type: `application/pdf`
- Content-Disposition: `attachment; filename="invoice-{orderCode}.pdf"`
- Binary PDF data

**Example Request:**

```bash
GET /api/customer/orders/550e8400-e29b-41d4-a716-446655440000/invoice
Authorization: Bearer <customer-jwt-token>
```

**Error Responses:**

- `404`: Order not found or doesn't belong to the customer
- `500`: Error generating invoice PDF

---

### 2. Admin Invoice Download

**GET** `/api/admin/orders/:orderId/invoice`

Downloads invoice PDF for any order (admin access).

**Authentication Required:** Yes (Admin only)

**Parameters:**

- `orderId` (string, required) - The unique order ID

**Response:**

- Content-Type: `application/pdf`
- Content-Disposition: `attachment; filename="invoice-{orderCode}.pdf"`
- Binary PDF data

**Example Request:**

```bash
GET /api/admin/orders/550e8400-e29b-41d4-a716-446655440000/invoice
Authorization: Bearer <admin-jwt-token>
```

**Error Responses:**

- `404`: Order not found
- `500`: Error generating invoice PDF

---

### 3. Supplier Invoice Download

**GET** `/api/supplier/orders/:orderId/invoice`

Downloads invoice PDF for the supplier's own orders.

**Authentication Required:** Yes (Supplier only)

**Parameters:**

- `orderId` (string, required) - The unique order ID

**Response:**

- Content-Type: `application/pdf`
- Content-Disposition: `attachment; filename="invoice-{orderCode}.pdf"`
- Binary PDF data

**Example Request:**

```bash
GET /api/supplier/orders/550e8400-e29b-41d4-a716-446655440000/invoice
Authorization: Bearer <supplier-jwt-token>
```

**Error Responses:**

- `404`: Order not found or doesn't belong to the supplier
- `500`: Error generating invoice PDF

---

## Invoice Template Features

The generated PDF invoice includes:

### Header Section

- Company logo and branding ("🎆 CrackersCraze")
- Invoice title and order code
- Professional styling

### Customer Information

- Customer name, email, phone, WhatsApp
- Delivery address
- Dropoff point details (if applicable)

### Order Information

- Invoice date
- Order status with color-coded badges
- Payment status with color-coded badges
- Payment mode
- Order notes (if any)

### Items Table

- Product name and description
- Product category
- Quantity
- Unit price
- Line total

### Totals Section

- Subtotal
- Coupon discount (if applied)
- Final total amount

### Supplier Information

- Supplier shop name and address
- Years of operation
- Brands provided
- Rating (if available)

### Footer

- Thank you message
- Generation timestamp
- Contact information

## Status Badge Colors

### Order Status

- `pending` - Orange (#f39c12)
- `confirmed` - Blue (#3498db)
- `packed` - Purple (#9b59b6)
- `dispatched` - Orange (#e67e22)
- `delivered` - Green (#27ae60)
- `cancelled` - Red (#e74c3c)

### Payment Status

- `pending` - Orange (#f39c12)
- `paid` - Green (#27ae60)
- `failed` - Red (#e74c3c)

## Implementation Details

### Dependencies

- `html-pdf-node` - PDF generation from HTML
- `puppeteer` - Headless browser for rendering

### Template Engine

- Custom lightweight template engine with Mustache-like syntax
- Supports variables: `{{variable}}`
- Supports nested properties: `{{object.property}}`
- Supports conditional blocks: `{{#condition}}...{{/condition}}`
- Supports arrays: `{{#items}}...{{/items}}`

### File Naming Convention

Generated PDF files are named: `invoice-{orderCode}.pdf`

Example: `invoice-ORD12345678.pdf`

### Security

- Customers can only access their own order invoices
- Suppliers can only access their own order invoices
- Admins can access all order invoices
- Proper JWT authentication required for all endpoints

### Error Handling

- Comprehensive error messages
- Proper HTTP status codes
- Logging for debugging invoice generation issues

## Usage Examples

### Frontend JavaScript (Customer)

```javascript
// Download invoice for an order
const downloadInvoice = async (orderId) => {
  try {
    const response = await fetch(`/api/customer/orders/${orderId}/invoice`, {
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
    });

    if (response.ok) {
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoice-${orderId}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } else {
      console.error("Failed to download invoice");
    }
  } catch (error) {
    console.error("Error downloading invoice:", error);
  }
};
```

### cURL Example

```bash
# Download customer invoice
curl -H "Authorization: Bearer <customer-token>" \
     -o "invoice.pdf" \
     "https://your-api.com/api/customer/orders/ORDER_ID/invoice"
```

## File Structure

```
utils/
├── pdfGenerator.js          # PDF generation utility
└── templates/
    └── invoice-template.html # HTML template for invoices
```
