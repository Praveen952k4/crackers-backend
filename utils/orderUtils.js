const {
  getDeliveryCharge: getDeliveryChargeFromSettings,
} = require("./adminSettings");

/**
 * Utility functions for order calculations
 */

/**
 * Get delivery charge from admin settings
 * @returns {Promise<number>} Delivery charge amount
 */
async function getDeliveryCharge() {
  return await getDeliveryChargeFromSettings();
}

module.exports = {
  getDeliveryCharge,
};
