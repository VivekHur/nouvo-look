-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "adminViewedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Order_source_adminViewedAt_idx" ON "Order"("source", "adminViewedAt");
