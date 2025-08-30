const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get all notices
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, search } = req.query;

    const where = {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { message: { contains: search, mode: "insensitive" } },
              { emoji: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [notices, total] = await Promise.all([
      prisma.notice.findMany({
        where,
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.notice.count({ where }),
    ]);

    res.json({
      notices,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error("Error fetching notices:", error);
    res.status(500).json({ error: "Failed to fetch notices" });
  }
});

// Get active notices for frontend
router.get("/active", async (req, res) => {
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
    });

    res.json({ notices });
  } catch (error) {
    console.error("Error fetching active notices:", error);
    res.status(500).json({ error: "Failed to fetch active notices" });
  }
});

// Get a single notice
router.get("/:id", auth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const notice = await prisma.notice.findUnique({
      where: { id },
    });

    if (!notice) {
      return res.status(404).json({ error: "Notice not found" });
    }

    res.json({ notice });
  } catch (error) {
    console.error("Error fetching notice:", error);
    res.status(500).json({ error: "Failed to fetch notice" });
  }
});

// Create a new notice
router.post("/", auth, requireAdmin, async (req, res) => {
  try {
    const { message, emoji, priority, status, startDate, endDate } = req.body;

    // Validation
    if (!message || message.trim() === "") {
      return res.status(400).json({ error: "Message is required" });
    }

    const notice = await prisma.notice.create({
      data: {
        message,
        emoji: emoji || null,
        priority: priority || 0,
        status: status || "active",
        startDate: startDate ? new Date(startDate) : new Date(),
        endDate: endDate ? new Date(endDate) : null,
        createdBy: req.user.id,
      },
    });

    res.status(201).json({ notice });
  } catch (error) {
    console.error("Error creating notice:", error);
    res.status(500).json({ error: "Failed to create notice" });
  }
});

// Update a notice
router.put("/:id", auth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { message, emoji, priority, status, startDate, endDate } = req.body;

    // Validation
    if (!message || message.trim() === "") {
      return res.status(400).json({ error: "Message is required" });
    }

    const existingNotice = await prisma.notice.findUnique({
      where: { id },
    });

    if (!existingNotice) {
      return res.status(404).json({ error: "Notice not found" });
    }

    const updatedNotice = await prisma.notice.update({
      where: { id },
      data: {
        message,
        emoji: emoji || null,
        priority: priority !== undefined ? priority : existingNotice.priority,
        status: status || existingNotice.status,
        startDate: startDate ? new Date(startDate) : existingNotice.startDate,
        endDate: endDate ? new Date(endDate) : existingNotice.endDate,
      },
    });

    res.json({ notice: updatedNotice });
  } catch (error) {
    console.error("Error updating notice:", error);
    res.status(500).json({ error: "Failed to update notice" });
  }
});

// Toggle notice status
router.patch("/:id/toggle-status", auth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const existingNotice = await prisma.notice.findUnique({
      where: { id },
    });

    if (!existingNotice) {
      return res.status(404).json({ error: "Notice not found" });
    }

    const updatedNotice = await prisma.notice.update({
      where: { id },
      data: {
        status: existingNotice.status === "active" ? "inactive" : "active",
      },
    });

    res.json({ notice: updatedNotice });
  } catch (error) {
    console.error("Error toggling notice status:", error);
    res.status(500).json({ error: "Failed to toggle notice status" });
  }
});

// Delete a notice
router.delete("/:id", auth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const existingNotice = await prisma.notice.findUnique({
      where: { id },
    });

    if (!existingNotice) {
      return res.status(404).json({ error: "Notice not found" });
    }

    await prisma.notice.delete({
      where: { id },
    });

    res.json({ message: "Notice deleted successfully" });
  } catch (error) {
    console.error("Error deleting notice:", error);
    res.status(500).json({ error: "Failed to delete notice" });
  }
});

module.exports = router;
