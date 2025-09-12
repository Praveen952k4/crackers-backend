/**
 * Utility functions for order calculations
 */

/**
 * Get delivery charge from environment variable
 * @returns {number} Delivery charge amount
 */
function getDeliveryCharge() {
  return parseFloat(process.env.DELIVERY_CHARGE) || 0; // Default to 300 if not set
}

module.exports = {
  getDeliveryCharge,
};
