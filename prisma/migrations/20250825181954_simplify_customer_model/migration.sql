/*
  Warnings:

  - You are about to drop the column `addresses` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `dateOfBirth` on the `Customer` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."Customer" DROP COLUMN "addresses",
DROP COLUMN "dateOfBirth";
