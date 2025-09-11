const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get all notices
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, type, search } = req.query;

    const where = {
      ...(status ? { status } : {}),
      ...(type ? { type } : {}),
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

// Get active notices for frontend (with optional type filtering)
router.get("/active", async (req, res) => {
  try {
    const { type } = req.query;
    const now = new Date();

    const notices = await prisma.notice.findMany({
      where: {
        status: "active",
        ...(type ? { type } : {}),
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

// Get notices by type
router.get("/by-type/:type", async (req, res) => {
  try {
    const { type } = req.params;
    const { status = "active" } = req.query;

    // Validate type
    const validTypes = ["announcement", "offer", "flash", "update"];
    if (!validTypes.includes(type)) {
      return res.status(400).json({
        error:
          "Invalid type. Must be one of: announcement, offer, flash, update",
      });
    }

    const now = new Date();

    const notices = await prisma.notice.findMany({
      where: {
        type,
        status,
        AND: [
          { startDate: { lte: now } },
          {
            OR: [{ endDate: null }, { endDate: { gte: now } }],
          },
        ],
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    });

    res.json({ notices, type, count: notices.length });
  } catch (error) {
    console.error("Error fetching notices by type:", error);
    res.status(500).json({ error: "Failed to fetch notices by type" });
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
    const { message, emoji, type, priority, status, startDate, endDate } =
      req.body;

    // Validation
    if (!message || message.trim() === "") {
      return res.status(400).json({ error: "Message is required" });
    }

    // Validate type if provided
    const validTypes = ["announcement", "offer", "flash", "update"];
    if (type && !validTypes.includes(type)) {
      return res.status(400).json({
        error:
          "Invalid type. Must be one of: announcement, offer, flash, update",
      });
    }
    console.log(req.user)
    const notice = await prisma.notice.create({
      data: {
        message,
        emoji: emoji || null,
        type: type || "announcement",
        priority: priority || 0,
        status: status ? "active" : 'inactive',
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        createdBy: req.user.userId,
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
    const { message, emoji, type, priority, status, startDate, endDate } =
      req.body;

    // Validation
    if (!message || message.trim() === "") {
      return res.status(400).json({ error: "Message is required" });
    }

    // Validate type if provided
    const validTypes = ["announcement", "offer", "flash", "update"];
    if (type && !validTypes.includes(type)) {
      return res.status(400).json({
        error:
          "Invalid type. Must be one of: announcement, offer, flash, update",
      });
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
        type: type || existingNotice.type,
        priority: priority !== undefined ? priority : existingNotice.priority,
        status: status ? 'active' : 'inactive' || existingNotice.status,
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
