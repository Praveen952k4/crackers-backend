const mongoose = require('mongoose');

const deliverySchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  vehicleName: { type: String, required: true },
  vehicleNumber: { type: String, required: true },
  driverContactNumber: { type: String, required: true },
  cleanerContactNumber: String,
  numberOfCartons: { type: Number, required: true },
  destination: { type: String, required: true },
  pickupPoint: { type: String, required: true },
  customerName: { type: String, required: true },
  customerContactNumber: { type: String, required: true },
  status: {
    type: String,
    enum: ['assigned', 'in_transit', 'delivered', 'cancelled'],
    default: 'assigned'
  },
  assignedTransporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  assignedDate: { type: Date, default: Date.now },
  deliveryDate: Date,
  notes: String
}, { timestamps: true });

module.exports = mongoose.model('Delivery', deliverySchema);
