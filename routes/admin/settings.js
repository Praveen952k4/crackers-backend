const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Default settings configuration
const DEFAULT_SETTINGS = [
  {
    settingKey: "DELIVERY_CHARGE",
    settingValue: "300",
    description: "Standard delivery charge for all orders",
    dataType: "number",
  },
  {
    settingKey: "MINIMUM_CART_VALUE",
    settingValue: "100",
    description: "Minimum cart value required for checkout",
    dataType: "number",
  },
  {
    settingKey: "WEBSITE_NAME",
    settingValue: "CrackersCraze",
    description: "Website display name",
    dataType: "string",
  },
  {
    settingKey: "CURRENCY_SYMBOL",
    settingValue: "₹",
    description: "Currency symbol for pricing display",
    dataType: "string",
  },
];

// Get all settings
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const settings = await prisma.adminSettings.findMany({
      where: { isActive: true },
      orderBy: { settingKey: "asc" },
    });

    res.json({
      message: "Settings retrieved successfully",
      settings,
    });
  } catch (error) {
    console.error("Error fetching admin settings:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Get a specific setting by key
router.get("/:settingKey", auth, requireAdmin, async (req, res) => {
  try {
    const { settingKey } = req.params;

    const setting = await prisma.adminSettings.findFirst({
      where: {
        settingKey: settingKey.toUpperCase(),
        isActive: true,
      },
    });

    if (!setting) {
      return res.status(404).json({ message: "Setting not found" });
    }

    res.json({
      message: "Setting retrieved successfully",
      setting,
    });
  } catch (error) {
    console.error("Error fetching setting:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Initialize default settings (useful for first-time setup)
router.post("/initialize", auth, requireAdmin, async (req, res) => {
  try {
    const createdSettings = [];

    for (const defaultSetting of DEFAULT_SETTINGS) {
      // Check if setting already exists
      const existingSetting = await prisma.adminSettings.findFirst({
        where: { settingKey: defaultSetting.settingKey },
      });

      if (!existingSetting) {
        const newSetting = await prisma.adminSettings.create({
          data: {
            ...defaultSetting,
            createdBy: req.user.userId,
          },
        });
        createdSettings.push(newSetting);
      }
    }

    res.json({
      message: `Initialized ${createdSettings.length} default settings`,
      createdSettings,
    });
  } catch (error) {
    console.error("Error initializing settings:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Create or update a setting
router.post("/", auth, requireAdmin, async (req, res) => {
  try {
    const {
      settingKey,
      settingValue,
      description,
      dataType = "string",
    } = req.body;

    if (!settingKey || settingValue === undefined) {
      return res.status(400).json({
        message: "Setting key and value are required",
      });
    }

    // Validate data type
    if (!["string", "number", "boolean"].includes(dataType)) {
      return res.status(400).json({
        message: "Data type must be one of: string, number, boolean",
      });
    }

    // Validate value based on data type
    if (dataType === "number" && isNaN(Number(settingValue))) {
      return res.status(400).json({
        message: "Setting value must be a valid number for number data type",
      });
    }

    if (
      dataType === "boolean" &&
      !["true", "false"].includes(settingValue.toLowerCase())
    ) {
      return res.status(400).json({
        message:
          "Setting value must be 'true' or 'false' for boolean data type",
      });
    }

    // Check if setting exists
    const existingSetting = await prisma.adminSettings.findFirst({
      where: { settingKey: settingKey.toUpperCase() },
    });

    let setting;

    if (existingSetting) {
      // Update existing setting
      setting = await prisma.adminSettings.update({
        where: { id: existingSetting.id },
        data: {
          settingValue: settingValue.toString(),
          description,
          dataType,
          updatedBy: req.user.userId,
          isActive: true,
        },
      });
    } else {
      // Create new setting
      setting = await prisma.adminSettings.create({
        data: {
          settingKey: settingKey.toUpperCase(),
          settingValue: settingValue.toString(),
          description,
          dataType,
          createdBy: req.user.userId,
        },
      });
    }

    res.json({
      message: existingSetting
        ? "Setting updated successfully"
        : "Setting created successfully",
      setting,
    });
  } catch (error) {
    console.error("Error creating/updating setting:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update a specific setting
router.put("/:settingKey", auth, requireAdmin, async (req, res) => {
  try {
    const { settingKey } = req.params;
    const { settingValue, description, dataType } = req.body;

    if (settingValue === undefined) {
      return res.status(400).json({
        message: "Setting value is required",
      });
    }

    // Find the setting
    const existingSetting = await prisma.adminSettings.findFirst({
      where: {
        settingKey: settingKey.toUpperCase(),
        isActive: true,
      },
    });

    if (!existingSetting) {
      return res.status(404).json({ message: "Setting not found" });
    }

    // Validate value based on current or new data type
    const currentDataType = dataType || existingSetting.dataType;

    if (currentDataType === "number" && isNaN(Number(settingValue))) {
      return res.status(400).json({
        message: "Setting value must be a valid number",
      });
    }

    if (
      currentDataType === "boolean" &&
      !["true", "false"].includes(settingValue.toLowerCase())
    ) {
      return res.status(400).json({
        message: "Setting value must be 'true' or 'false'",
      });
    }

    // Update the setting
    const updatedSetting = await prisma.adminSettings.update({
      where: { id: existingSetting.id },
      data: {
        settingValue: settingValue.toString(),
        ...(description && { description }),
        ...(dataType && { dataType }),
        updatedBy: req.user.userId,
      },
    });

    res.json({
      message: "Setting updated successfully",
      setting: updatedSetting,
    });
  } catch (error) {
    console.error("Error updating setting:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Delete/deactivate a setting
router.delete("/:settingKey", auth, requireAdmin, async (req, res) => {
  try {
    const { settingKey } = req.params;

    const setting = await prisma.adminSettings.findFirst({
      where: {
        settingKey: settingKey.toUpperCase(),
        isActive: true,
      },
    });

    if (!setting) {
      return res.status(404).json({ message: "Setting not found" });
    }

    // Soft delete by setting isActive to false
    await prisma.adminSettings.update({
      where: { id: setting.id },
      data: {
        isActive: false,
        updatedBy: req.user.userId,
      },
    });

    res.json({
      message: "Setting deactivated successfully",
    });
  } catch (error) {
    console.error("Error deleting setting:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Bulk update multiple settings
router.post("/bulk-update", auth, requireAdmin, async (req, res) => {
  try {
    const { settings } = req.body;

    if (!Array.isArray(settings) || settings.length === 0) {
      return res.status(400).json({
        message: "Settings array is required",
      });
    }

    const updatedSettings = [];
    const errors = [];

    for (const settingData of settings) {
      try {
        const { settingKey, settingValue, description, dataType } = settingData;

        if (!settingKey || settingValue === undefined) {
          errors.push(`Setting key and value are required for ${settingKey}`);
          continue;
        }

        // Find existing setting
        const existingSetting = await prisma.adminSettings.findFirst({
          where: { settingKey: settingKey.toUpperCase() },
        });

        let setting;

        if (existingSetting) {
          setting = await prisma.adminSettings.update({
            where: { id: existingSetting.id },
            data: {
              settingValue: settingValue.toString(),
              description,
              dataType: dataType || existingSetting.dataType,
              updatedBy: req.user.userId,
              isActive: true,
            },
          });
        } else {
          setting = await prisma.adminSettings.create({
            data: {
              settingKey: settingKey.toUpperCase(),
              settingValue: settingValue.toString(),
              description,
              dataType: dataType || "string",
              createdBy: req.user.userId,
            },
          });
        }

        updatedSettings.push(setting);
      } catch (error) {
        errors.push(
          `Error processing ${settingData.settingKey}: ${error.message}`
        );
      }
    }

    res.json({
      message: `Bulk update completed. ${updatedSettings.length} settings updated successfully`,
      updatedSettings,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("Error in bulk update:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
