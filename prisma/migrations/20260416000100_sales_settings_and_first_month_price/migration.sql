-- CreateTable
CREATE TABLE "SalesSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "promotionalFirstMonthPrice" REAL NOT NULL DEFAULT 119.9,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- AlterTable
ALTER TABLE "DailyReport" ADD COLUMN "firstMonthOfferUnitPrice" REAL NOT NULL DEFAULT 29.9;
