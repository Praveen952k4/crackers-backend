/*
  Warnings:

  - You are about to drop the column `userId` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `Supplier` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `Transporter` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."Customer" DROP CONSTRAINT "Customer_userId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Supplier" DROP CONSTRAINT "Supplier_userId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Transporter" DROP CONSTRAINT "Transporter_userId_fkey";

-- DropIndex
DROP INDEX "public"."Customer_userId_key";

-- DropIndex
DROP INDEX "public"."Supplier_userId_key";

-- DropIndex
DROP INDEX "public"."Transporter_userId_key";

-- AlterTable
ALTER TABLE "public"."Customer" DROP COLUMN "userId";

-- AlterTable
ALTER TABLE "public"."Supplier" DROP COLUMN "userId";

-- AlterTable
ALTER TABLE "public"."Transporter" DROP COLUMN "userId";

-- AddForeignKey
ALTER TABLE "public"."Customer" ADD CONSTRAINT "Customer_id_fkey" FOREIGN KEY ("id") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Supplier" ADD CONSTRAINT "Supplier_id_fkey" FOREIGN KEY ("id") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Transporter" ADD CONSTRAINT "Transporter_id_fkey" FOREIGN KEY ("id") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
