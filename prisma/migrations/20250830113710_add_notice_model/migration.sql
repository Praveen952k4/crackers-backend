-- CreateEnum
CREATE TYPE "public"."NoticeStatus" AS ENUM ('active', 'inactive');

-- CreateTable
CREATE TABLE "public"."Notice" (
    "id" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "emoji" TEXT,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "status" "public"."NoticeStatus" NOT NULL DEFAULT 'active',
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Notice_pkey" PRIMARY KEY ("id")
);
