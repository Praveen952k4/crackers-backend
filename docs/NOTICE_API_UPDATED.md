# Notice API Documentation - Updated with Type Field

## Overview

The Notice API has been updated to include a `type` field that categorizes notices into different types. This allows for better organization and filtering of notices.

## Notice Types

- `announcement` - General announcements (default)
- `offer` - Special offers and promotions
- `flash` - Flash sales or urgent notifications
- `update` - System updates or important information

## Updated Endpoints

### 1. Get All Notices (Admin)

**GET** `/api/admin/notices`

**Query Parameters:**

- `page` (number, optional) - Page number (default: 1)
- `limit` (number, optional) - Items per page (default: 10)
- `status` (string, optional) - Filter by status: "active" or "inactive"
- `type` (string, optional) - Filter by type: "announcement", "offer", "flash", "update"
- `search` (string, optional) - Search in message and emoji

**Example Request:**

```bash
GET /api/admin/notices?type=offer&status=active&page=1&limit=5
```

**Response:**

```json
{
  "notices": [
    {
      "id": "uuid",
      "message": "50% Off on all crackers!",
      "emoji": "🎆",
      "type": "offer",
      "priority": 5,
      "status": "active",
      "startDate": "2025-09-10T00:00:00.000Z",
      "endDate": "2025-09-20T23:59:59.000Z",
      "createdBy": "admin-uuid",
      "createdAt": "2025-09-10T10:00:00.000Z",
      "updatedAt": "2025-09-10T10:00:00.000Z"
    }
  ],
  "pagination": {
    "total": 15,
    "page": 1,
    "limit": 5,
    "pages": 3
  }
}
```

### 2. Get Active Notices (Public)

**GET** `/api/admin/notices/active`

**Query Parameters:**

- `type` (string, optional) - Filter by type

**Example Request:**

```bash
GET /api/admin/notices/active?type=flash
```

### 3. Get Notices by Type

**GET** `/api/admin/notices/by-type/:type`

**Path Parameters:**

- `type` (string, required) - Notice type: "announcement", "offer", "flash", "update"

**Query Parameters:**

- `status` (string, optional) - Filter by status (default: "active")

**Example Request:**

```bash
GET /api/admin/notices/by-type/offer
```

**Response:**

```json
{
  "notices": [...],
  "type": "offer",
  "count": 5
}
```

### 4. Create Notice (Admin)

**POST** `/api/admin/notices`

**Request Body:**

```json
{
  "message": "Special Diwali offer - 30% off!",
  "emoji": "🎆",
  "type": "offer",
  "priority": 5,
  "status": "active",
  "startDate": "2025-09-10T00:00:00.000Z",
  "endDate": "2025-09-25T23:59:59.000Z"
}
```

**Validation:**

- `message` is required
- `type` must be one of: "announcement", "offer", "flash", "update"
- If `type` is not provided, defaults to "announcement"

### 5. Update Notice (Admin)

**PUT** `/api/admin/notices/:id`

**Request Body:**

```json
{
  "message": "Updated message",
  "emoji": "🎉",
  "type": "flash",
  "priority": 10,
  "status": "active",
  "startDate": "2025-09-10T00:00:00.000Z",
  "endDate": "2025-09-15T23:59:59.000Z"
}
```

## Frontend Usage Examples

### Get All Offers

```javascript
const getOffers = async () => {
  const response = await fetch("/api/admin/notices/active?type=offer");
  const data = await response.json();
  return data.notices;
};
```

### Get Flash Notifications

```javascript
const getFlashNotices = async () => {
  const response = await fetch("/api/admin/notices/by-type/flash");
  const data = await response.json();
  return data.notices;
};
```

### Create Different Types of Notices

```javascript
// Create an offer notice
const createOffer = async (offerData) => {
  const response = await fetch("/api/admin/notices", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      ...offerData,
      type: "offer",
    }),
  });
  return response.json();
};

// Create a flash notice
const createFlashNotice = async (flashData) => {
  const response = await fetch("/api/admin/notices", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      ...flashData,
      type: "flash",
      priority: 10, // High priority for flash notices
    }),
  });
  return response.json();
};
```

## Migration Information

The migration has been applied to add the `type` field to existing notices:

- All existing notices will have `type` set to "announcement" (default)
- The database schema is now in sync with the codebase
- No data was lost during the migration

## Database Schema

```sql
-- Notice table structure
CREATE TABLE Notice (
  id String PRIMARY KEY DEFAULT uuid(),
  message String NOT NULL,
  emoji String,
  type NoticeType DEFAULT 'announcement',
  priority Int DEFAULT 0,
  status NoticeStatus DEFAULT 'active',
  startDate DateTime DEFAULT now(),
  endDate DateTime,
  createdBy String NOT NULL,
  createdAt DateTime DEFAULT now(),
  updatedAt DateTime DEFAULT now()
);

-- Enum definitions
CREATE TYPE NoticeType AS ENUM ('announcement', 'offer', 'flash', 'update');
CREATE TYPE NoticeStatus AS ENUM ('active', 'inactive');
```

## Use Cases by Type

### 1. Announcements

- General company news
- Holiday greetings
- Policy updates
- Service announcements

### 2. Offers

- Discount promotions
- Bundle deals
- Seasonal sales
- Loyalty program benefits

### 3. Flash

- Limited time offers
- Urgent notifications
- Breaking news
- Critical updates

### 4. Updates

- System maintenance notices
- Feature updates
- Version releases
- Service improvements

This update provides better categorization and filtering capabilities for notices, making it easier to manage different types of content and display relevant information to users.
