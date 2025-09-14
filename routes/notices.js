const express = require("express");
const { prisma } = require("../lib/prisma");

const router = express.Router();

// Get all active notices for the frontend
router.get("/", async (req, res) => {
  try {
    const now = new Date();

    const notices = await prisma.notice.findMany({
      where: {
        status: "active",
        AND: [
          { startDate: { lte: now } },
          {
            OR: [{ endDate: null }, { endDate: { gte: now } }],
          },
        ],
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        message: true,
        type: true,
      },
    });

    res.json({ notices });
  } catch (error) {
    console.error("Error fetching notices:", error);
    res.status(500).json({ error: "Failed to fetch notices" });
  }
});

// Min Cart value
router.get("/:settingKey", async (req, res) => {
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
module.exports = router;
