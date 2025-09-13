const { prisma } = require("../lib/prisma");

/**
 * Cache for admin settings to avoid frequent database queries
 */
let settingsCache = new Map();
let cacheTimestamp = 0;
const CACHE_DURATION = 15 * 60 * 1000; // 15 minutes in milliseconds

/**
 * Get a specific admin setting value
 * @param {string} settingKey - The setting key to retrieve
 * @param {string|number|boolean} defaultValue - Default value if setting not found
 * @returns {Promise<string|number|boolean>} The setting value
 */
async function getAdminSetting(settingKey, defaultValue = null) {
  try {
    // Check cache first
    const now = Date.now();
    if (
      settingsCache.has(settingKey) &&
      now - cacheTimestamp < CACHE_DURATION
    ) {
      return settingsCache.get(settingKey);
    }

    // Fetch from database
    const setting = await prisma.adminSettings.findFirst({
      where: {
        settingKey: settingKey.toUpperCase(),
        isActive: true,
      },
    });

    if (!setting) {
      return defaultValue;
    }

    // Parse value based on data type
    let value = setting.settingValue;
    switch (setting.dataType) {
      case "number":
        value = parseFloat(value);
        break;
      case "boolean":
        value = value.toLowerCase() === "true";
        break;
      case "string":
      default:
        // Keep as string
        break;
    }

    // Update cache
    settingsCache.set(settingKey, value);
    cacheTimestamp = now;

    return value;
  } catch (error) {
    console.error(`Error fetching admin setting ${settingKey}:`, error);
    return defaultValue;
  }
}

/**
 * Get multiple admin settings at once
 * @param {string[]} settingKeys - Array of setting keys to retrieve
 * @returns {Promise<Object>} Object with setting keys as properties
 */
async function getAdminSettings(settingKeys) {
  try {
    const settings = await prisma.adminSettings.findMany({
      where: {
        settingKey: { in: settingKeys.map((key) => key.toUpperCase()) },
        isActive: true,
      },
    });

    const result = {};

    for (const setting of settings) {
      let value = setting.settingValue;
      switch (setting.dataType) {
        case "number":
          value = parseFloat(value);
          break;
        case "boolean":
          value = value.toLowerCase() === "true";
          break;
        case "string":
        default:
          // Keep as string
          break;
      }
      result[setting.settingKey] = value;
    }

    return result;
  } catch (error) {
    console.error("Error fetching admin settings:", error);
    return {};
  }
}

/**
 * Clear the settings cache (useful after updating settings)
 */
function clearSettingsCache() {
  settingsCache.clear();
  cacheTimestamp = 0;
}

/**
 * Get delivery charge from admin settings
 * @returns {Promise<number>} Delivery charge amount
 */
async function getDeliveryCharge() {
  try {
    const deliveryCharge = await getAdminSetting("DELIVERY_CHARGE", 300);
    return Number(deliveryCharge) || 300;
  } catch (error) {
    console.error("Error fetching delivery charge:", error);
    // Return default value if admin setting fails
    return 300;
  }
}

/**
 * Get minimum cart value from admin settings
 * @returns {Promise<number>} Minimum cart value
 */
async function getMinimumCartValue() {
  try {
    const minimumCartValue = await getAdminSetting("MINIMUM_CART_VALUE", 100);
    return Number(minimumCartValue) || 100;
  } catch (error) {
    console.error("Error fetching minimum cart value:", error);
    return 100; // Default minimum cart value
  }
}

/**
 * Update an admin setting (and clear cache)
 * @param {string} settingKey - The setting key
 * @param {string|number|boolean} settingValue - The new value
 * @param {string} updatedBy - User ID who updated the setting
 * @returns {Promise<Object>} Updated setting object
 */
async function updateAdminSetting(settingKey, settingValue, updatedBy) {
  try {
    const existingSetting = await prisma.adminSettings.findFirst({
      where: { settingKey: settingKey.toUpperCase() },
    });

    let setting;

    if (existingSetting) {
      setting = await prisma.adminSettings.update({
        where: { id: existingSetting.id },
        data: {
          settingValue: settingValue.toString(),
          updatedBy,
          isActive: true,
        },
      });
    } else {
      setting = await prisma.adminSettings.create({
        data: {
          settingKey: settingKey.toUpperCase(),
          settingValue: settingValue.toString(),
          dataType:
            typeof settingValue === "number"
              ? "number"
              : typeof settingValue === "boolean"
              ? "boolean"
              : "string",
          createdBy: updatedBy,
        },
      });
    }

    // Clear cache after update
    clearSettingsCache();

    return setting;
  } catch (error) {
    console.error("Error updating admin setting:", error);
    throw error;
  }
}

module.exports = {
  getAdminSetting,
  getAdminSettings,
  clearSettingsCache,
  getDeliveryCharge,
  getMinimumCartValue,
  updateAdminSetting,
};
