# Image Upload Feature Documentation

## Overview

This document explains how to use the image upload functionality for products and categories in the CrackersCraze backend API.

## Features Implemented

### 1. Product Image Upload

- **Endpoint**: `POST /api/admin/products`
- **File Field**: `image`
- **Upload Directory**: `/uploads/products/`
- **File Size Limit**: 5MB
- **Supported Formats**: JPG, JPEG, PNG, GIF, WebP

### 2. Category Image Upload

- **Endpoint**: `POST /api/admin/categories`
- **File Field**: `image`
- **Upload Directory**: `/uploads/categories/`
- **File Size Limit**: 5MB
- **Supported Formats**: JPG, JPEG, PNG, GIF, WebP

### 3. Image Update Support

- **Product Update**: `PUT /api/admin/products/:productId`
- **Category Update**: `PUT /api/admin/categories/:id`
- Automatically deletes old images when new ones are uploaded

### 4. Image Cleanup

- Automatically deletes associated images when products/categories are deleted
- Prevents orphaned files on the server

## Frontend Implementation Guide

### 1. HTML Form Example

```html
<!-- Product Form -->
<form id="productForm" enctype="multipart/form-data">
  <input type="text" name="name" placeholder="Product Name" required />
  <input type="number" name="originalMRP" placeholder="Price" required />
  <input type="file" name="image" accept="image/*" />
  <textarea name="description" placeholder="Description"></textarea>
  <input type="url" name="youtubeUrl" placeholder="YouTube URL" />
  <input type="number" name="stock" placeholder="Stock" />
  <select name="categoryId">
    <option value="">Select Category</option>
    <!-- Category options -->
  </select>
  <button type="submit">Add Product</button>
</form>

<!-- Category Form -->
<form id="categoryForm" enctype="multipart/form-data">
  <input type="text" name="name" placeholder="Category Name" required />
  <input type="file" name="image" accept="image/*" />
  <label> <input type="checkbox" name="isActive" checked /> Active </label>
  <button type="submit">Add Category</button>
</form>
```

### 2. JavaScript/Fetch Example

```javascript
// Add Product with Image
async function addProduct() {
  const form = document.getElementById("productForm");
  const formData = new FormData(form);

  try {
    const response = await fetch("/api/admin/products", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
      body: formData,
    });

    const result = await response.json();

    if (response.ok) {
      console.log("Product added successfully:", result);
      console.log("Image uploaded:", result.imageUploaded);
      console.log("Image URL:", result.product.image);
    } else {
      console.error("Error:", result.message);
    }
  } catch (error) {
    console.error("Network error:", error);
  }
}

// Add Category with Image
async function addCategory() {
  const form = document.getElementById("categoryForm");
  const formData = new FormData(form);

  try {
    const response = await fetch("/api/admin/categories", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
      body: formData,
    });

    const result = await response.json();

    if (response.ok) {
      console.log("Category added successfully:", result);
      console.log("Image uploaded:", result.imageUploaded);
      console.log("Image URL:", result.category.image);
    } else {
      console.error("Error:", result.message);
    }
  } catch (error) {
    console.error("Network error:", error);
  }
}

// Update Product with Image
async function updateProduct(productId) {
  const form = document.getElementById("updateProductForm");
  const formData = new FormData(form);

  try {
    const response = await fetch(`/api/admin/products/${productId}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
      body: formData,
    });

    const result = await response.json();

    if (response.ok) {
      console.log("Product updated successfully:", result);
      console.log("New image uploaded:", result.imageUploaded);
    } else {
      console.error("Error:", result.message);
    }
  } catch (error) {
    console.error("Network error:", error);
  }
}
```

### 3. React.js Example

```jsx
import React, { useState } from "react";

function ProductForm() {
  const [formData, setFormData] = useState({
    name: "",
    originalMRP: "",
    description: "",
    youtubeUrl: "",
    stock: "",
    categoryId: "",
  });
  const [imageFile, setImageFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const data = new FormData();

    // Add form fields
    Object.keys(formData).forEach((key) => {
      if (formData[key]) {
        data.append(key, formData[key]);
      }
    });

    // Add image file if selected
    if (imageFile) {
      data.append("image", imageFile);
    }

    try {
      const response = await fetch("/api/admin/products", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        body: data,
      });

      const result = await response.json();

      if (response.ok) {
        console.log("Product added successfully:", result);
        // Reset form or redirect
      } else {
        console.error("Error:", result.message);
      }
    } catch (error) {
      console.error("Network error:", error);
    } finally {
      setLoading(false);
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

      <input
        type="file"
        accept="image/*"
        onChange={(e) => setImageFile(e.target.files[0])}
      />

      <textarea
        placeholder="Description"
        value={formData.description}
        onChange={(e) =>
          setFormData({ ...formData, description: e.target.value })
        }
      />

      <button type="submit" disabled={loading}>
        {loading ? "Adding..." : "Add Product"}
      </button>
    </form>
  );
}
```

## GoDaddy Web Hosting Setup

### 1. File Upload Directory Structure

Create the following directory structure on your GoDaddy hosting:

```
public_html/
├── your-app/
│   ├── index.js (your main server file)
│   ├── uploads/
│   │   ├── products/
│   │   └── categories/
│   └── ... (other app files)
```

### 2. File Permissions

Set proper permissions for the uploads directory:

```bash
chmod 755 uploads/
chmod 755 uploads/products/
chmod 755 uploads/categories/
```

### 3. .htaccess Configuration (Optional)

Create a `.htaccess` file in the uploads directory to prevent direct execution:

```apache
# Prevent execution of PHP files in uploads directory
<Files *.php>
  Order Deny,Allow
  Deny from all
</Files>

# Set cache headers for images
<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType image/jpg "access plus 1 month"
  ExpiresByType image/jpeg "access plus 1 month"
  ExpiresByType image/gif "access plus 1 month"
  ExpiresByType image/png "access plus 1 month"
  ExpiresByType image/webp "access plus 1 month"
</IfModule>
```

### 4. Environment Variables

Set the following environment variables on GoDaddy:

```bash
NODE_ENV=production
PORT=3000  # or whatever port GoDaddy assigns
```

### 5. Domain Configuration

If your domain is `https://yoursite.com`, images will be accessible at:

- Products: `https://yoursite.com/uploads/products/filename.jpg`
- Categories: `https://yoursite.com/uploads/categories/filename.jpg`

## API Response Examples

### Successful Product Creation

```json
{
  "message": "Product added successfully",
  "product": {
    "id": "uuid-here",
    "name": "Test Product",
    "description": "Product description",
    "originalMRP": 100,
    "image": "https://yoursite.com/uploads/products/image-1234567890-123456789.jpg",
    "youtubeUrl": null,
    "stock": 50,
    "isActive": true,
    "createdAt": "2025-09-11T10:30:00.000Z",
    "updatedAt": "2025-09-11T10:30:00.000Z",
    "categoryId": "category-uuid",
    "productCategory": {
      "id": "category-uuid",
      "name": "Category Name"
    }
  },
  "imageUploaded": true
}
```

### Error Responses

```json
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

// Missing required fields
{
  "message": "Name and originalMRP are required"
}
```

## Security Considerations

1. **File Type Validation**: Only image files are allowed
2. **File Size Limits**: Maximum 5MB per file
3. **Unique Filenames**: Automatic timestamped filename generation
4. **Authentication Required**: All upload endpoints require admin authentication
5. **Error Handling**: Proper cleanup of uploaded files on errors

## Testing the Implementation

1. **Start the server**: `npm start`
2. **Test with Postman**:
   - Set method to POST
   - URL: `http://localhost:5000/api/admin/products`
   - Headers: `Authorization: Bearer your_admin_token`
   - Body: form-data with fields like `name`, `originalMRP`, and `image` (file)
3. **Verify image access**: Visit the returned image URL in browser

## Troubleshooting

### Common Issues:

1. **Permission Denied**: Check directory permissions (755 for directories)
2. **File Not Found**: Ensure uploads directory exists and is writable
3. **Large File Errors**: Check both multer limits and server limits
4. **CORS Issues**: Ensure CORS is properly configured for file uploads

### Debug Mode:

Enable detailed logging by setting `NODE_ENV=development` to see full error messages.
