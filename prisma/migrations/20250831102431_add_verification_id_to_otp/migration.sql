-- AlterTable
ALTER TABLE "public"."OtpCode" ADD COLUMN     "verificationId" TEXT,
ALTER COLUMN "codeHash" DROP NOT NULL;
