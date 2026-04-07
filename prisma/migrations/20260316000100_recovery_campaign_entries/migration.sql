CREATE TABLE "RecoveryCampaignEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "campaignTotalRecoveredCount" INTEGER NOT NULL DEFAULT 0,
    "dailyRecoveredCount" INTEGER NOT NULL DEFAULT 0,
    "recoveryActionUnitValue" REAL NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RecoveryCampaignEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "RecoveryCampaignEntry_userId_date_key" ON "RecoveryCampaignEntry"("userId", "date");
CREATE INDEX "RecoveryCampaignEntry_date_idx" ON "RecoveryCampaignEntry"("date");
CREATE INDEX "RecoveryCampaignEntry_userId_idx" ON "RecoveryCampaignEntry"("userId");
