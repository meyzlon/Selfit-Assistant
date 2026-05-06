-- CreateTable
CREATE TABLE "CommissionMonthlyReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "month" TEXT NOT NULL,
    "revenueReceived" REAL NOT NULL DEFAULT 0,
    "recoveredAmount" REAL NOT NULL DEFAULT 0,
    "delinquencyPercent" REAL NOT NULL DEFAULT 8,
    "npsScore" REAL NOT NULL DEFAULT 70,
    "npsResponseRate" REAL NOT NULL DEFAULT 20,
    "updatedByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "CommissionMonthlyReport_month_key" ON "CommissionMonthlyReport"("month");
