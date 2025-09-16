const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function populateDistrictField() {
  try {
    console.log("Starting to populate district field...");

    // Get all dropoff points
    const dropoffPoints = await prisma.dropoffPoint.findMany();
    console.log(`Found ${dropoffPoints.length} dropoff points`);

    if (dropoffPoints.length === 0) {
      console.log("No dropoff points found");
      return;
    }

    // Check if they already have district values
    const pointsWithDistrict = dropoffPoints.filter((point) => point.district);
    const pointsWithoutDistrict = dropoffPoints.filter(
      (point) => !point.district
    );

    console.log(`Points with district: ${pointsWithDistrict.length}`);
    console.log(`Points without district: ${pointsWithoutDistrict.length}`);

    if (pointsWithoutDistrict.length > 0) {
      console.log(
        "Points without district need manual update. Here are the current dropoff points:"
      );
      dropoffPoints.forEach((point) => {
        console.log(
          `- ID: ${point.id}, Name: ${point.name}, District: ${
            point.district || "NULL"
          }, State: ${point.state}`
        );
      });

      // Since the city data might be lost, we'll need to update manually
      // For now, let's just set a placeholder value
      console.log(
        "\nUpdating points without district with placeholder values..."
      );

      for (const point of pointsWithoutDistrict) {
        await prisma.dropoffPoint.update({
          where: { id: point.id },
          data: { district: "District_Placeholder" },
        });
        console.log(`Updated ${point.name} with placeholder district`);
      }
    }

    console.log("District field population completed!");
  } catch (error) {
    console.error("Error populating district field:", error);
  } finally {
    await prisma.$disconnect();
  }
}

populateDistrictField();
