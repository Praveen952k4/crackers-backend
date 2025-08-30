# Scrolling Notice Points Feature

This document outlines the implementation of the scrolling notice points feature that displays important announcements, news, or promotions on the frontend website.

## Overview

The scrolling notice points feature allows administrators to add, edit, and remove notice messages that will be displayed as a scrolling ticker on various pages of the frontend website. These notices can include text and emoji characters.

## Database Model

A new `Notice` model has been added to the database schema with the following fields:

- `id`: Unique identifier for the notice
- `message`: The text content of the notice
- `emoji`: Optional emoji to display alongside the message
- `priority`: Numeric value to determine display order (higher values shown first)
- `status`: Either 'active' or 'inactive'
- `startDate`: When the notice should start being displayed
- `endDate`: Optional date when the notice should stop being displayed
- `createdBy`: ID of the admin user who created the notice
- `createdAt`: Timestamp of when the notice was created
- `updatedAt`: Timestamp of when the notice was last updated

## API Endpoints

### Admin Endpoints

- `GET /api/admin/notices`: Get all notices (with pagination and filtering)
- `GET /api/admin/notices/:id`: Get a single notice by ID
- `POST /api/admin/notices`: Create a new notice
- `PUT /api/admin/notices/:id`: Update an existing notice
- `PATCH /api/admin/notices/:id/toggle-status`: Toggle a notice's active status
- `DELETE /api/admin/notices/:id`: Delete a notice

### Public Endpoints

- `GET /api/notices`: Get all active notices for display on the frontend

## Frontend Implementation Guide

### Admin Panel

Add a new section to the admin dashboard for managing notices. This should include:

1. A table/list view of all notices with:
   - Message text
   - Status (active/inactive)
   - Date range
   - Actions (edit, delete, toggle status)
2. A form for adding/editing notices with fields for:
   - Message text
   - Emoji (optional)
   - Priority
   - Status
   - Start date
   - End date (optional)

### Frontend Display Component

Create a reusable component for displaying scrolling notices on the frontend:

```jsx
// Example React component
import { useState, useEffect } from "react";
import "./NoticeScroller.css";

const NoticeScroller = () => {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchNotices = async () => {
      try {
        const response = await fetch("/api/notices");
        const data = await response.json();

        if (data.notices) {
          setNotices(data.notices);
        }
      } catch (error) {
        console.error("Error fetching notices:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchNotices();

    // Refresh notices every 5 minutes
    const intervalId = setInterval(fetchNotices, 5 * 60 * 1000);

    return () => clearInterval(intervalId);
  }, []);

  if (loading) return null;
  if (notices.length === 0) return null;

  return (
    <div className="notice-scroller-container">
      <div className="notice-scroller">
        {notices.map((notice) => (
          <div key={notice.id} className="notice-item">
            {notice.emoji && (
              <span className="notice-emoji">{notice.emoji}</span>
            )}
            <span className="notice-message">{notice.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default NoticeScroller;
```

## CSS Styling

Add the following CSS to style the notice scroller:

```css
.notice-scroller-container {
  width: 100%;
  background-color: #f8f9fa;
  border-top: 1px solid #e9ecef;
  border-bottom: 1px solid #e9ecef;
  overflow: hidden;
}

.notice-scroller {
  display: flex;
  white-space: nowrap;
  animation: scroll 30s linear infinite;
}

.notice-item {
  display: inline-flex;
  align-items: center;
  padding: 0.5rem 1rem;
  margin-right: 2rem;
}

.notice-emoji {
  font-size: 1.2rem;
  margin-right: 0.5rem;
}

.notice-message {
  font-weight: 500;
}

@keyframes scroll {
  0% {
    transform: translateX(100%);
  }
  100% {
    transform: translateX(-100%);
  }
}
```

## Usage

Place the `NoticeScroller` component at the top of the main layout or on specific pages where announcements should be displayed.

## Best Practices

1. Keep notices concise and to the point
2. Use emojis sparingly to highlight important notices
3. Set appropriate start and end dates for time-sensitive announcements
4. Remove or deactivate outdated notices
5. Use priority to control which notices appear first in the scroller
