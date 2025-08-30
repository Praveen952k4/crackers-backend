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
        emoji: true,
      },
    });

    res.json({ notices });
  } catch (error) {
    console.error("Error fetching notices:", error);
    res.status(500).json({ error: "Failed to fetch notices" });
  }
});

module.exports = router;
