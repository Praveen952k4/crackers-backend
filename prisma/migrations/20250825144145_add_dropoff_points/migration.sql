-- CreateEnum
CREATE TYPE "public"."DropoffPointStatus" AS ENUM ('active', 'inactive', 'maintenance');

-- AlterTable
ALTER TABLE "public"."Delivery" ADD COLUMN     "dropoffPointId" TEXT;

-- AlterTable
ALTER TABLE "public"."Order" ADD COLUMN     "dropoffPointId" TEXT;

-- CreateTable
CREATE TABLE "public"."DropoffPoint" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "landmark" TEXT,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "pincode" TEXT NOT NULL,
    "contactNumber" TEXT,
    "coordinates" JSONB,
    "status" "public"."DropoffPointStatus" NOT NULL DEFAULT 'active',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DropoffPoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."TransporterDropoffPoint" (
    "id" TEXT NOT NULL,
    "transporterId" TEXT NOT NULL,
    "dropoffPointId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TransporterDropoffPoint_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TransporterDropoffPoint_transporterId_dropoffPointId_key" ON "public"."TransporterDropoffPoint"("transporterId", "dropoffPointId");

-- AddForeignKey
ALTER TABLE "public"."TransporterDropoffPoint" ADD CONSTRAINT "TransporterDropoffPoint_transporterId_fkey" FOREIGN KEY ("transporterId") REFERENCES "public"."Transporter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."TransporterDropoffPoint" ADD CONSTRAINT "TransporterDropoffPoint_dropoffPointId_fkey" FOREIGN KEY ("dropoffPointId") REFERENCES "public"."DropoffPoint"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Order" ADD CONSTRAINT "Order_dropoffPointId_fkey" FOREIGN KEY ("dropoffPointId") REFERENCES "public"."DropoffPoint"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Delivery" ADD CONSTRAINT "Delivery_dropoffPointId_fkey" FOREIGN KEY ("dropoffPointId") REFERENCES "public"."DropoffPoint"("id") ON DELETE SET NULL ON UPDATE CASCADE;
