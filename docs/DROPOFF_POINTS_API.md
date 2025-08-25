# Dropoff Points API Documentation

This document outlines the API endpoints related to dropoff point management in the system. These endpoints allow administrators to create, manage, and assign dropoff points for deliveries.

## Overview

Dropoff points are designated locations where customers can choose to have their orders delivered. This system allows:

- Administrators to manage dropoff points (add, edit, delete)
- Administrators to assign transporters to specific dropoff points
- Customers to select dropoff points when placing orders
- The system to assign transport agents for delivery based on dropoff point assignments

## Authentication

All endpoints require administrator authentication. Include a valid JWT token in the `Authorization` header.

```
Authorization: Bearer <token>
```

## Endpoints

### List All Dropoff Points

```
GET /admin/dropoff-points
```

Retrieves a paginated list of all dropoff points with optional filtering.

**Query Parameters:**

- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 10)
- `status` (optional): Filter by status ('active', 'inactive', 'maintenance')
- `city` (optional): Filter by city
- `search` (optional): Search in name, address, landmark, city, state, pincode

**Response:**

```json
{
  "dropoffPoints": [
    {
      "id": "uuid",
      "name": "Location Name",
      "address": "Full address",
      "landmark": "Nearby landmark",
      "city": "City name",
      "state": "State name",
      "pincode": "123456",
      "contactNumber": "9876543210",
      "coordinates": { "lat": 12.345, "lng": 67.89 },
      "status": "active",
      "isActive": true,
      "createdAt": "2025-08-25T10:00:00Z",
      "updatedAt": "2025-08-25T10:00:00Z",
      "transporters": [
        {
          "id": "uuid",
          "transporter": {
            "id": "uuid",
            "user": {
              "name": "Transporter Name",
              "phoneNumber": "9876543210"
            }
          },
          "assignedAt": "2025-08-25T10:00:00Z"
        }
      ]
    }
  ],
  "totalPages": 5,
  "currentPage": 1,
  "total": 50
}
```

### Get Specific Dropoff Point

```
GET /admin/dropoff-points/:id
```

Retrieves detailed information about a specific dropoff point.

**Response:**

```json
{
  "dropoffPoint": {
    "id": "uuid",
    "name": "Location Name",
    "address": "Full address",
    "landmark": "Nearby landmark",
    "city": "City name",
    "state": "State name",
    "pincode": "123456",
    "contactNumber": "9876543210",
    "coordinates": { "lat": 12.345, "lng": 67.890 },
    "status": "active",
    "isActive": true,
    "createdAt": "2025-08-25T10:00:00Z",
    "updatedAt": "2025-08-25T10:00:00Z",
    "transporters": [...],
    "orders": [...],
    "deliveries": [...]
  }
}
```

### Create Dropoff Point

```
POST /admin/dropoff-points
```

Creates a new dropoff point in the system.

**Request Body:**

```json
{
  "name": "Location Name",
  "address": "Full address",
  "landmark": "Nearby landmark (optional)",
  "city": "City name",
  "state": "State name",
  "pincode": "123456",
  "contactNumber": "9876543210 (optional)",
  "coordinates": { "lat": 12.345, "lng": 67.890 } (optional),
  "status": "active (optional, default: active)"
}
```

**Response:**

```json
{
  "message": "Dropoff point created successfully",
  "dropoffPoint": {
    "id": "uuid",
    "name": "Location Name",
    "address": "Full address",
    "landmark": "Nearby landmark",
    "city": "City name",
    "state": "State name",
    "pincode": "123456",
    "contactNumber": "9876543210",
    "coordinates": { "lat": 12.345, "lng": 67.89 },
    "status": "active",
    "isActive": true,
    "createdAt": "2025-08-25T10:00:00Z",
    "updatedAt": "2025-08-25T10:00:00Z"
  }
}
```

### Update Dropoff Point

```
PUT /admin/dropoff-points/:id
```

Updates an existing dropoff point.

**Request Body:**

```json
{
  "name": "Updated Location Name",
  "address": "Updated address",
  "landmark": "Updated landmark",
  "city": "Updated city",
  "state": "Updated state",
  "pincode": "654321",
  "contactNumber": "0123456789",
  "coordinates": { "lat": 12.345, "lng": 67.89 },
  "status": "maintenance",
  "isActive": true
}
```

**Response:**

```json
{
  "message": "Dropoff point updated successfully",
  "dropoffPoint": {
    "id": "uuid",
    "name": "Updated Location Name",
    "address": "Updated address",
    "landmark": "Updated landmark",
    "city": "Updated city",
    "state": "Updated state",
    "pincode": "654321",
    "contactNumber": "0123456789",
    "coordinates": { "lat": 12.345, "lng": 67.89 },
    "status": "maintenance",
    "isActive": true,
    "createdAt": "2025-08-25T10:00:00Z",
    "updatedAt": "2025-08-25T11:00:00Z"
  }
}
```

### Delete Dropoff Point

```
DELETE /admin/dropoff-points/:id
```

Deletes a dropoff point if it's not being used in any orders or deliveries.

**Response (Success):**

```json
{
  "message": "Dropoff point deleted successfully"
}
```

**Response (Error - In Use):**

```json
{
  "message": "Cannot delete this dropoff point as it is being used in orders or deliveries"
}
```

### Assign Transporter to Dropoff Point

```
POST /admin/dropoff-points/:id/assign-transporter
```

Assigns a transporter to serve a specific dropoff point.

**Request Body:**

```json
{
  "transporterId": "uuid"
}
```

**Response:**

```json
{
  "message": "Transporter assigned to dropoff point successfully",
  "assignment": {
    "id": "uuid",
    "transporterId": "uuid",
    "dropoffPointId": "uuid",
    "isActive": true,
    "assignedAt": "2025-08-25T10:00:00Z",
    "transporter": {
      "id": "uuid",
      "user": {
        "name": "Transporter Name",
        "phoneNumber": "9876543210"
      }
    },
    "dropoffPoint": {
      "id": "uuid",
      "name": "Location Name",
      "address": "Full address",
      "city": "City name",
      "state": "State name",
      "pincode": "123456"
    }
  }
}
```

### Remove Transporter from Dropoff Point

```
DELETE /admin/dropoff-points/:id/remove-transporter/:transporterId
```

Removes a transporter's assignment from a dropoff point.

**Response:**

```json
{
  "message": "Transporter removed from dropoff point successfully"
}
```

## Delivery with Dropoff Point

When creating a delivery, you can now specify a dropoff point.

### Create Delivery with Dropoff Point

```
POST /admin/deliveries
```

**Request Body:**

```json
{
  "orderId": "uuid",
  "transporterUserId": "uuid",
  "numberOfCartons": 3,
  "destination": "Delivery destination",
  "pickupPoint": "Pickup location",
  "customerName": "Customer Name",
  "customerContactNumber": "9876543210",
  "dropoffPointId": "uuid"
}
```

**Important Notes:**

- The system will verify that the selected transporter is assigned to the specified dropoff point
- If the transporter is not assigned to the dropoff point, the request will be rejected

**Response (Success):**

```json
{
  "message": "Delivery assigned successfully",
  "delivery": {
    "id": "uuid",
    "orderId": "uuid",
    "transporterUserId": "uuid",
    "numberOfCartons": 3,
    "destination": "Delivery destination",
    "pickupPoint": "Pickup location",
    "customerName": "Customer Name",
    "customerContactNumber": "9876543210",
    "dropoffPointId": "uuid",
    "status": "assigned",
    "assignedDate": "2025-08-25T10:00:00Z",
    "order": {...},
    "transporter": {...},
    "dropoffPoint": {...}
  }
}
```

**Response (Error - Incompatible Assignment):**

```json
{
  "message": "This transporter is not assigned to the selected dropoff point",
  "suggestion": "Either choose a different transporter or a different dropoff point"
}
```

## Dashboard Statistics

The dashboard now includes a count of total dropoff points:

```
GET /admin/dashboard
```

**Response:**

```json
{
  "statistics": {
    "totalOrders": 150,
    "pendingOrders": 25,
    "totalCustomers": 100,
    "totalSuppliers": 20,
    "totalProducts": 500,
    "totalDropoffPoints": 30,
    "totalRevenue": 250000
  },
  "recentOrders": [...],
  "recentContacts": [...]
}
```
