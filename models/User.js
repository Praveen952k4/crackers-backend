const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema({
  street: String,
  city: String,
  state: String,
  zip: String,
  country: String,
  district: String,
  taluk: String,
  pickupPoint: String
}, { _id: false });

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: {
    type: String,
    enum: ['customer', 'supplier', 'admin', 'transporter'],
    required: true
  },
  accountInfo: {
    name: String,
    phone: String,
    whatsappNumber: String,
    email: String,
    district: String,
    taluk: String,
    pickupPoint: String
  },
  addresses: [{
    type: addressSchema,
    required: function() { return this.role === 'customer'; }
  }],
  
  // Supplier specific fields
  supplierInfo: {
    shopName: String,
    activeYears: Number,
    brandsProvided: [String],
    contactNumber: String,
    location: String,
    productCategories: [String],
    gstNumber: String,
    experience: Number
  },
  
  // Transporter specific fields
  transporterInfo: {
    vehicleName: String,
    vehicleNumber: String,
    driverContactNumber: String,
    cleanerContactNumber: String,
    assignedDeliveries: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Delivery'
    }]
  },
  
  isBlacklisted: {
    type: Boolean,
    default: false
  },
  
  isActive: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
