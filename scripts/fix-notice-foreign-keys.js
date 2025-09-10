const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function fixNoticeForeignKeys() {
  try {
    console.log("Starting Notice foreign key data migration...");

    // Get all existing notices
    const notices = await prisma.notice.findMany({
      select: {
        id: true,
        createdBy: true,
        message: true,
      },
    });

    console.log(`Found ${notices.length} notices to check`);

    // Get all existing admin users
    const adminUsers = await prisma.user.findMany({
      where: {
        role: "admin",
      },
      select: {
        id: true,
        email: true,
      },
    });

    console.log(`Found ${adminUsers.length} admin users`);

    if (adminUsers.length === 0) {
      console.log("No admin users found. Creating a default admin user...");

      // Create a default admin user for notices
      const defaultAdmin = await prisma.user.create({
        data: {
          email: "admin@crackerscraze.com",
          phone: "9999999999",
          role: "admin",
          isVerified: true,
        },
      });

      console.log(`Created default admin user: ${defaultAdmin.id}`);
      adminUsers.push(defaultAdmin);
    }

    const defaultAdminId = adminUsers[0].id;
    console.log(`Using admin user ID: ${defaultAdminId} as default`);

    // Check which notices have invalid createdBy values
    const validUserIds = await prisma.user.findMany({
      select: { id: true },
    });
    const validUserIdSet = new Set(validUserIds.map((user) => user.id));

    const invalidNotices = notices.filter(
      (notice) => !validUserIdSet.has(notice.createdBy)
    );

    console.log(
      `Found ${invalidNotices.length} notices with invalid createdBy values`
    );

    // Update invalid notices to point to the default admin
    for (const notice of invalidNotices) {
      await prisma.notice.update({
        where: { id: notice.id },
        data: { createdBy: defaultAdminId },
      });

      console.log(
        `Updated notice "${notice.message.substring(
          0,
          50
        )}..." to use admin ID: ${defaultAdminId}`
      );
    }

    console.log("Notice foreign key data migration completed successfully!");
  } catch (error) {
    console.error("Error during notice foreign key migration:", error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the migration
fixNoticeForeignKeys()
  .then(() => {
    console.log("Migration script completed");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Migration script failed:", error);
    process.exit(1);
  });
