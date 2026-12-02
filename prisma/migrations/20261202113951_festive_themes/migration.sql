-- CreateEnum
CREATE TYPE "ThemeKey" AS ENUM ('CHRISTMAS', 'VALENTINE', 'DIWALI', 'CNY');

-- AlterTable
ALTER TABLE "Setting" ADD COLUMN     "themeMode" TEXT NOT NULL DEFAULT 'AUTO';

-- CreateTable
CREATE TABLE "Theme" (
    "key" "ThemeKey" NOT NULL,
    "bannerEn" TEXT NOT NULL DEFAULT '',
    "bannerFr" TEXT NOT NULL DEFAULT '',
    "bannerUrl" TEXT,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Theme_pkey" PRIMARY KEY ("key")
);
