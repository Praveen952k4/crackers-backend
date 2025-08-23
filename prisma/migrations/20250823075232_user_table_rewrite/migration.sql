/*
  Warnings:

  - The primary key for the `Customer` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `aadhaarHash` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `emailVerifiedAt` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `legalName` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `phoneVerifiedAt` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `assignedTransporterUserId` on the `Delivery` table. All the data in the column will be lost.
  - You are about to drop the column `cleanerContactNumber` on the `Delivery` table. All the data in the column will be lost.
  - You are about to drop the column `driverContactNumber` on the `Delivery` table. All the data in the column will be lost.
  - You are about to drop the column `vehicleName` on the `Delivery` table. All the data in the column will be lost.
  - You are about to drop the column `vehicleNumber` on the `Delivery` table. All the data in the column will be lost.
  - You are about to drop the column `customerDetails` on the `Order` table. All the data in the column will be lost.
  - You are about to drop the column `selectedSupplierUserId` on the `Order` table. All the data in the column will be lost.
  - You are about to drop the column `supplierUserId` on the `OrderItem` table. All the data in the column will be lost.
  - You are about to drop the column `createdById` on the `Product` table. All the data in the column will be lost.
  - You are about to drop the column `activeYears` on the `SupplierPrice` table. All the data in the column will be lost.
  - You are about to drop the column `brandsProvided` on the `SupplierPrice` table. All the data in the column will be lost.
  - You are about to drop the column `shopName` on the `SupplierPrice` table. All the data in the column will be lost.
  - You are about to drop the column `supplierUserId` on the `SupplierPrice` table. All the data in the column will be lost.
  - You are about to drop the column `accountInfo` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `addresses` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `isActive` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `supplierInfo` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `transporterInfo` on the `User` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[userId]` on the table `Customer` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[aadhaarNumber]` on the table `Customer` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[productId,supplierId]` on the table `SupplierPrice` will be added. If there are existing duplicate values, this will fail.
  - The required column `id` was added to the `Customer` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.
  - Added the required column `customerMobile` to the `Order` table without a default value. This is not possible if the table is not empty.
  - Added the required column `customerName` to the `Order` table without a default value. This is not possible if the table is not empty.
  - Added the required column `deliveryAddress` to the `Order` table without a default value. This is not possible if the table is not empty.
  - Added the required column `supplierUserId` to the `Order` table without a default value. This is not possible if the table is not empty.
  - Added the required column `supplierId` to the `SupplierPrice` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `SupplierPrice` table without a default value. This is not possible if the table is not empty.
  - Added the required column `name` to the `User` table without a default value. This is not possible if the table is not empty.
  - Made the column `phoneNumber` on table `User` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "public"."Delivery" DROP CONSTRAINT "Delivery_assignedTransporterUserId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Order" DROP CONSTRAINT "Order_selectedSupplierUserId_fkey";

-- DropForeignKey
ALTER TABLE "public"."OrderItem" DROP CONSTRAINT "OrderItem_supplierUserId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Product" DROP CONSTRAINT "Product_createdById_fkey";

-- DropForeignKey
ALTER TABLE "public"."SupplierPrice" DROP CONSTRAINT "SupplierPrice_supplierUserId_fkey";

-- DropIndex
DROP INDEX "public"."Customer_aadhaarHash_key";

-- DropIndex
DROP INDEX "public"."SupplierPrice_productId_supplierUserId_key";

-- AlterTable
ALTER TABLE "public"."Customer" DROP CONSTRAINT "Customer_pkey",
DROP COLUMN "aadhaarHash",
DROP COLUMN "emailVerifiedAt",
DROP COLUMN "legalName",
DROP COLUMN "phoneVerifiedAt",
ADD COLUMN     "aadhaarNumber" TEXT,
ADD COLUMN     "addresses" JSONB[],
ADD COLUMN     "id" TEXT NOT NULL,
ADD COLUMN     "whatsappNumber" TEXT,
ADD CONSTRAINT "Customer_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "public"."Delivery" DROP COLUMN "assignedTransporterUserId",
DROP COLUMN "cleanerContactNumber",
DROP COLUMN "driverContactNumber",
DROP COLUMN "vehicleName",
DROP COLUMN "vehicleNumber",
ADD COLUMN     "transporterUserId" TEXT;

-- AlterTable
ALTER TABLE "public"."Order" DROP COLUMN "customerDetails",
DROP COLUMN "selectedSupplierUserId",
ADD COLUMN     "customerEmail" TEXT,
ADD COLUMN     "customerMobile" TEXT NOT NULL,
ADD COLUMN     "customerName" TEXT NOT NULL,
ADD COLUMN     "customerWhatsapp" TEXT,
ADD COLUMN     "deliveryAddress" TEXT NOT NULL,
ADD COLUMN     "supplierUserId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "public"."OrderItem" DROP COLUMN "supplierUserId";

-- AlterTable
ALTER TABLE "public"."Product" DROP COLUMN "createdById";

-- AlterTable
ALTER TABLE "public"."SupplierPrice" DROP COLUMN "activeYears",
DROP COLUMN "brandsProvided",
DROP COLUMN "shopName",
DROP COLUMN "supplierUserId",
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "supplierId" TEXT NOT NULL,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "public"."User" DROP COLUMN "accountInfo",
DROP COLUMN "addresses",
DROP COLUMN "isActive",
DROP COLUMN "supplierInfo",
DROP COLUMN "transporterInfo",
ADD COLUMN     "isFullyRegistered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "name" TEXT NOT NULL,
ALTER COLUMN "email" DROP NOT NULL,
ALTER COLUMN "phoneNumber" SET NOT NULL;

-- CreateTable
CREATE TABLE "public"."Supplier" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "shopName" TEXT NOT NULL,
    "shopAddress" TEXT NOT NULL,
    "activeYears" INTEGER NOT NULL,
    "brandsProvided" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Transporter" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "vehicleName" TEXT NOT NULL,
    "vehicleNumber" TEXT NOT NULL,
    "driverContactNumber" TEXT NOT NULL,
    "cleanerContactNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Transporter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Cart" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cart_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_userId_key" ON "public"."Supplier"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Transporter_userId_key" ON "public"."Transporter"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Transporter_vehicleNumber_key" ON "public"."Transporter"("vehicleNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Cart_customerId_productId_key" ON "public"."Cart"("customerId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_userId_key" ON "public"."Customer"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_aadhaarNumber_key" ON "public"."Customer"("aadhaarNumber");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierPrice_productId_supplierId_key" ON "public"."SupplierPrice"("productId", "supplierId");

-- AddForeignKey
ALTER TABLE "public"."Supplier" ADD CONSTRAINT "Supplier_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Transporter" ADD CONSTRAINT "Transporter_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SupplierPrice" ADD CONSTRAINT "SupplierPrice_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "public"."Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Order" ADD CONSTRAINT "Order_supplierUserId_fkey" FOREIGN KEY ("supplierUserId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Delivery" ADD CONSTRAINT "Delivery_transporterUserId_fkey" FOREIGN KEY ("transporterUserId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Cart" ADD CONSTRAINT "Cart_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "public"."Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Cart" ADD CONSTRAINT "Cart_productId_fkey" FOREIGN KEY ("productId") REFERENCES "public"."Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
