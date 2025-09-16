const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function fixDropoffPointData() {
  try {
    console.log("Fixing dropoff point data...");

    // Update the Chennai dropoff point with proper data
    const result = await prisma.dropoffPoint.update({
      where: { id: "dc12623a-3379-4b3f-96b5-fef1cc724487" },
      data: {
        district: "Chennai",
        state: "Tamil Nadu", // Fixing the state as Chennai is in Tamil Nadu, not Kerala
      },
    });

    console.log("Updated dropoff point:", result);
    console.log("Dropoff point data fixed successfully!");
  } catch (error) {
    console.error("Error fixing dropoff point data:", error);
  } finally {
    await prisma.$disconnect();
  }
}

fixDropoffPointData();
