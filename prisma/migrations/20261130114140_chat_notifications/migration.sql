-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "adminNotifiedAt" TIMESTAMP(3),
ADD COLUMN     "customerNotifiedAt" TIMESTAMP(3);
