/*
  Warnings:

  - You are about to drop the column `aadhaarLast4` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `aadhaarNumber` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `aadhaarRef` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `kycMeta` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `kycProvider` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `kycStatus` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `kycVerifiedAt` on the `Customer` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "public"."Customer_aadhaarNumber_key";

-- AlterTable
ALTER TABLE "public"."Customer" DROP COLUMN "aadhaarLast4",
DROP COLUMN "aadhaarNumber",
DROP COLUMN "aadhaarRef",
DROP COLUMN "kycMeta",
DROP COLUMN "kycProvider",
DROP COLUMN "kycStatus",
DROP COLUMN "kycVerifiedAt";
