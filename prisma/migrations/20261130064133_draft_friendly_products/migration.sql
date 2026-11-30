-- DropForeignKey
ALTER TABLE "Product" DROP CONSTRAINT "Product_categoryId_fkey";

-- AlterTable
ALTER TABLE "Order" ALTER COLUMN "phone" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Product" ALTER COLUMN "titleEn" SET DEFAULT '',
ALTER COLUMN "descriptionEn" SET DEFAULT '',
ALTER COLUMN "categoryId" DROP NOT NULL,
ALTER COLUMN "condition" DROP NOT NULL,
ALTER COLUMN "price" SET DEFAULT 0;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
