CREATE TABLE "ReminderItem" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "notes" TEXT,
  "taskDate" DATETIME,
  "startTime" TEXT,
  "endTime" TEXT,
  "remindAt" DATETIME,
  "isDone" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "ReminderItem_userId_fkey"
    FOREIGN KEY ("userId")
    REFERENCES "User" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE
);

CREATE INDEX "ReminderItem_userId_taskDate_idx" ON "ReminderItem"("userId", "taskDate");
CREATE INDEX "ReminderItem_userId_remindAt_idx" ON "ReminderItem"("userId", "remindAt");
