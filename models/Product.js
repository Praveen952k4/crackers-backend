const mongoose = require('mongoose');

const supplierPriceSchema = new mongoose.Schema({
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  price: { type: Number, required: true },
  shopName: String,
  activeYears: Number,
  brandsProvided: [String],
  isAvailable: { type: Boolean, default: true }
}, { _id: false });

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  category: { type: String, required: true },
  description: String,
  originalMRP: { type: Number, required: true }, // Original MRP set by admin
  supplierPrices: [supplierPriceSchema], // prices set by suppliers
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  isActive: { type: Boolean, default: true },
  image: String,
  stock: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
