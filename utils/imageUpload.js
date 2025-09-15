const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Ensure upload directories exist
const ensureDirectoryExists = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

// Configure storage for different upload types
const createStorage = (uploadPath) => {
  // Use UPLOADS_DIR env variable or fallback to local uploads folder
  const baseUploadsDir =
    process.env.UPLOADS_DIR || path.join(__dirname, "..", "uploads");
  return multer.diskStorage({
    destination: (req, file, cb) => {
      const fullPath = path.join(baseUploadsDir, uploadPath);
      ensureDirectoryExists(fullPath);
      cb(null, fullPath);
    },
    filename: (req, file, cb) => {
      // Generate unique filename with timestamp
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const fileExtension = path.extname(file.originalname);
      const fileName = `${file.fieldname}-${uniqueSuffix}${fileExtension}`;
      cb(null, fileName);
    },
  });
};

// File filter to only allow images
const imageFileFilter = (req, file, cb) => {
  // Check if file is an image
  if (file.mimetype.startsWith("image/")) {
    cb(null, true);
  } else {
    cb(new Error("Only image files are allowed!"), false);
  }
};

// Create multer configurations for different upload types
const productImageUpload = multer({
  storage: createStorage("products"),
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
});

const categoryImageUpload = multer({
  storage: createStorage("categories"),
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
});

// Helper function to get the URL for an uploaded file
const getImageUrl = (req, filename, type = "products") => {
  if (!filename) return null;

  // For production (GoDaddy), use environment variable if set
  if (
    process.env.NODE_ENV === "production" &&
    process.env.PRODUCTION_BASE_URL
  ) {
    return `${process.env.PRODUCTION_BASE_URL}/uploads/${type}/${filename}`;
  }

  // For local development or if no production URL is set
  const protocol = req.protocol;
  const host = req.get("host");
  return `${protocol}://${host}/uploads/${type}/${filename}`;
};

// Helper function to delete an image file
const deleteImage = (imagePath) => {
  try {
    // Use UPLOADS_DIR env variable or fallback to local uploads folder
    const baseUploadsDir =
      process.env.UPLOADS_DIR || path.join(__dirname, "..", "uploads");
    const fullPath = path.join(
      baseUploadsDir,
      imagePath.replace(/^uploads[\/]/, "")
    );
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
      return true;
    }
  } catch (error) {
    console.error("Error deleting image:", error);
  }
  return false;
};

// Middleware to handle multer errors
const handleMulterError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        error: "File too large",
        message: "Image file size cannot exceed 5MB",
      });
    }
    if (error.code === "LIMIT_UNEXPECTED_FILE") {
      return res.status(400).json({
        error: "Unexpected field",
        message: "Unexpected file field",
      });
    }
  }

  if (error.message === "Only image files are allowed!") {
    return res.status(400).json({
      error: "Invalid file type",
      message: "Only image files (PNG, JPG, JPEG, GIF, WebP) are allowed",
    });
  }

  next(error);
};

module.exports = {
  productImageUpload,
  categoryImageUpload,
  getImageUrl,
  deleteImage,
  handleMulterError,
};
