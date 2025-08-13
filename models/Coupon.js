const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  discountType: {
    type: String,
    enum: ['fixed', 'percentage'],
    required: true
  },
  discountValue: { type: Number, required: true },
  minOrderAmount: { type: Number, default: 0 },
  maxDiscount: { type: Number },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  isActive: { type: Boolean, default: true },
  usageLimit: { type: Number, default: -1 }, // -1 means unlimited
  usedCount: { type: Number, default: 0 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  description: String
}, { timestamps: true });

// Virtual for checking if coupon is valid
couponSchema.virtual('isValid').get(function() {
  const now = new Date();
  return this.isActive && 
         now >= this.startDate && 
         now <= this.endDate && 
         (this.usageLimit === -1 || this.usedCount < this.usageLimit);
});

// Method to calculate discount
couponSchema.methods.calculateDiscount = function(orderAmount) {
  if (!this.isValid || orderAmount < this.minOrderAmount) {
    return 0;
  }
  
  let discount = 0;
  if (this.discountType === 'fixed') {
    discount = this.discountValue;
  } else if (this.discountType === 'percentage') {
    discount = (orderAmount * this.discountValue) / 100;
  }
  
  if (this.maxDiscount) {
    discount = Math.min(discount, this.maxDiscount);
  }
  
  return Math.min(discount, orderAmount);
};

module.exports = mongoose.model('Coupon', couponSchema);
