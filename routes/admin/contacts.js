const express = require("express");
const { auth, requireAdmin } = require("../../middleware/auth");
const { prisma } = require("../../lib/prisma");

const router = express.Router();

// Get all contact enquiries
router.get("/", auth, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const where = status ? { status } : {};
    const [contacts, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        include: {
          repliedBy: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: Number(limit),
        skip: (Number(page) - 1) * Number(limit),
      }),
      prisma.contact.count({ where }),
    ]);
    res.json({
      contacts,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Update contact enquiry status
router.patch("/:contactId/status", auth, requireAdmin, async (req, res) => {
  try {
    const { status, adminNotes, isResolved } = req.body;
    const contact = await prisma.contact.update({
      where: { id: req.params.contactId },
      data: {
        status,
        adminNotes: adminNotes !== undefined ? adminNotes : undefined,
        isResolved: typeof isResolved === "boolean" ? isResolved : undefined,
        repliedAt: status === "replied" ? new Date() : undefined,
        repliedBy:
          status === "replied"
            ? { connect: { id: req.user.userId } }
            : undefined,
      },
    });
    res.json({ message: "Contact enquiry updated", contact });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
