# Image Upload Feature Documentation (Updated)

## Overview

This document explains how to use the **optional** image upload functionality for products and categories in the CrackersCraze backend API. **Images are completely optional** - you can create and manage products and categories without images.

## Key Features

⚠️ **Important: Images are completely optional!**

- Products can be created with just `name` and `originalMRP`
- Categories can be created with just `name`
- All endpoints work perfectly without images
- Images can be added, updated, or removed at any time

### 1. Product Image Upload (Optional)

- **Endpoint**: `POST /api/admin/products`
- **File Field**: `image` (optional)
- **Upload Directory**: `/uploads/products/`
- **File Size Limit**: 5MB
- **Supported Formats**: JPG, JPEG, PNG, GIF, WebP

### 2. Category Image Upload (Optional)

- **Endpoint**: `POST /api/admin/categories`
- **File Field**: `image` (optional)
- **Upload Directory**: `/uploads/categories/`
- **File Size Limit**: 5MB
- **Supported Formats**: JPG, JPEG, PNG, GIF, WebP

### 3. Image Update Support (Optional)

- **Product Update**: `PUT /api/admin/products/:productId`
- **Category Update**: `PUT /api/admin/categories/:id`
- If no image provided, existing image is preserved
- If new image uploaded, old image is automatically deleted

### 4. Image Removal Endpoints

- **Remove Product Image**: `DELETE /api/admin/products/:productId/image`
- **Remove Category Image**: `DELETE /api/admin/categories/:id/image`
- Explicitly removes images without affecting other data

### 5. Automatic Image Cleanup

- Images deleted when products/categories are deleted
- Old images cleaned up when new ones are uploaded
- No orphaned files on the server

## API Examples

### Creating Products/Categories WITHOUT Images

#### Create Product (No Image)

```bash
curl -X POST http://localhost:5000/api/admin/products \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "Test Product",
    "originalMRP": 100,
    "description": "Product description"
  }'
```

#### Create Category (No Image)

```bash
curl -X POST http://localhost:5000/api/admin/categories \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "Test Category",
    "isActive": true
  }'
```

### Creating Products/Categories WITH Images

#### Create Product (With Image)

```bash
curl -X POST http://localhost:5000/api/admin/products \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "name=Test Product" \
  -F "originalMRP=100" \
  -F "description=Product description" \
  -F "image=@/path/to/image.jpg"
```

#### Create Category (With Image)

```bash
curl -X POST http://localhost:5000/api/admin/categories \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "name=Test Category" \
  -F "isActive=true" \
  -F "image=@/path/to/image.jpg"
```

### Removing Images

```bash
# Remove product image
curl -X DELETE http://localhost:5000/api/admin/products/PRODUCT_ID/image \
  -H "Authorization: Bearer YOUR_TOKEN"

# Remove category image
curl -X DELETE http://localhost:5000/api/admin/categories/CATEGORY_ID/image \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Frontend Implementation

### JavaScript Example (No Image Required)

```javascript
// Create product without image
async function createProductWithoutImage() {
  const response = await fetch("/api/admin/products", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      name: "Test Product",
      originalMRP: 100,
      description: "Product description",
    }),
  });

  const result = await response.json();
  console.log("Product created:", result);
  // result.note will be "Product created without image"
}

// Create product with image
async function createProductWithImage() {
  const formData = new FormData();
  formData.append("name", "Test Product");
  formData.append("originalMRP", "100");
  formData.append("description", "Product description");
  formData.append("image", fileInput.files[0]); // Optional

  const response = await fetch("/api/admin/products", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const result = await response.json();
  console.log("Product created:", result);
  // result.note will be "Product created with image" or "Product created without image"
  // result.imageUploaded will be true/false
}

// Remove image from existing product
async function removeProductImage(productId) {
  const response = await fetch(`/api/admin/products/${productId}/image`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const result = await response.json();
  console.log("Image removed:", result);
}
```

### React Example

```jsx
import React, { useState } from "react";

function ProductForm() {
  const [formData, setFormData] = useState({
    name: "",
    originalMRP: "",
    description: "",
  });
  const [imageFile, setImageFile] = useState(null);
  const [includeImage, setIncludeImage] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    let requestData;
    let headers = { Authorization: `Bearer ${token}` };

    if (includeImage && imageFile) {
      // Create with image
      requestData = new FormData();
      Object.keys(formData).forEach((key) => {
        if (formData[key]) requestData.append(key, formData[key]);
      });
      requestData.append("image", imageFile);
    } else {
      // Create without image
      headers["Content-Type"] = "application/json";
      requestData = JSON.stringify(formData);
    }

    try {
      const response = await fetch("/api/admin/products", {
        method: "POST",
        headers,
        body: requestData,
      });

      const result = await response.json();
      console.log("Product created:", result);
      console.log("Note:", result.note);
    } catch (error) {
      console.error("Error:", error);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="text"
        placeholder="Product Name"
        value={formData.name}
        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
        required
      />

      <input
        type="number"
        placeholder="Price"
        value={formData.originalMRP}
        onChange={(e) =>
          setFormData({ ...formData, originalMRP: e.target.value })
        }
        required
      />

      <textarea
        placeholder="Description"
        value={formData.description}
        onChange={(e) =>
          setFormData({ ...formData, description: e.target.value })
        }
      />

      <label>
        <input
          type="checkbox"
          checked={includeImage}
          onChange={(e) => setIncludeImage(e.target.checked)}
        />
        Include image (optional)
      </label>

      {includeImage && (
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setImageFile(e.target.files[0])}
        />
      )}

      <button type="submit">Create Product</button>
    </form>
  );
}
```

## API Response Examples

### Success Responses

#### Product Created Without Image

```json
{
  "message": "Product added successfully",
  "product": {
    "id": "uuid-here",
    "name": "Test Product",
    "originalMRP": 100,
    "image": null,
    "description": "Product description",
    "isActive": true,
    "createdAt": "2025-09-11T10:30:00.000Z"
  },
  "imageUploaded": false,
  "note": "Product created without image"
}
```

#### Product Created With Image

```json
{
  "message": "Product added successfully",
  "product": {
    "id": "uuid-here",
    "name": "Test Product",
    "originalMRP": 100,
    "image": "https://yoursite.com/uploads/products/image-1234567890-123456789.jpg",
    "description": "Product description",
    "isActive": true,
    "createdAt": "2025-09-11T10:30:00.000Z"
  },
  "imageUploaded": true,
  "note": "Product created with image"
}
```

#### Image Removed Successfully

```json
{
  "message": "Product image removed successfully",
  "product": {
    "id": "uuid-here",
    "name": "Test Product",
    "image": null,
    "originalMRP": 100
  }
}
```

### Error Responses

```json
// Missing required fields (image is NOT required)
{
  "message": "Name and originalMRP are required. Image is optional."
}

// File too large
{
  "error": "File too large",
  "message": "Image file size cannot exceed 5MB"
}

// Invalid file type
{
  "error": "Invalid file type",
  "message": "Only image files (PNG, JPG, JPEG, GIF, WebP) are allowed"
}
```

## GoDaddy Hosting Setup

### Directory Structure

```
public_html/
├── your-app/
│   ├── index.js
│   ├── uploads/           # Optional directory
│   │   ├── products/      # Created automatically when needed
│   │   └── categories/    # Created automatically when needed
│   └── ... (other files)
```

### Permissions

```bash
chmod 755 uploads/
chmod 755 uploads/products/
chmod 755 uploads/categories/
```

### Environment Variables

```bash
NODE_ENV=production
PORT=3000
```

## Testing the Implementation

### 1. Test Without Image

```bash
# Test product creation without image
curl -X POST http://localhost:5000/api/admin/products \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"name":"Test Product","originalMRP":100}'
```

### 2. Test With Image

```bash
# Test product creation with image
curl -X POST http://localhost:5000/api/admin/products \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "name=Test Product" \
  -F "originalMRP=100" \
  -F "image=@test-image.jpg"
```

### 3. Test Image Removal

```bash
# Remove image from product
curl -X DELETE http://localhost:5000/api/admin/products/PRODUCT_ID/image \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Summary

✅ **Images are completely optional**
✅ **Products work without images**
✅ **Categories work without images**
✅ **Images can be added later**
✅ **Images can be removed anytime**
✅ **No breaking changes to existing functionality**

The API is designed to be flexible - use images when you need them, skip them when you don't!
