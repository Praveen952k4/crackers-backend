-- Create PaymentMode enum type
CREATE TYPE "PaymentMode" AS ENUM ('COD', 'UPI');

-- Adding paymentMode to Order model
ALTER TABLE "Order" ADD COLUMN "paymentMode" "PaymentMode";
