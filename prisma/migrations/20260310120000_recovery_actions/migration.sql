ALTER TABLE "DailyReport" ADD COLUMN "recoveryActionsCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DailyReport" ADD COLUMN "recoveryActionUnitValue" REAL NOT NULL DEFAULT 0;

CREATE TABLE "RecoverySettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "debtorStudentsCount" INTEGER NOT NULL DEFAULT 0,
    "recoveryActionValue" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

INSERT OR IGNORE INTO "RecoverySettings" ("id", "debtorStudentsCount", "recoveryActionValue", "updatedAt")
VALUES ('default', 0, 0, CURRENT_TIMESTAMP);
