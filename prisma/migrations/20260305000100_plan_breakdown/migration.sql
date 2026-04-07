ALTER TABLE "DailyReport" ADD COLUMN "lightPlansSold" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DailyReport" ADD COLUMN "plusPlansSold" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DailyReport" ADD COLUMN "megaPlusPlansSold" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DailyReport" ADD COLUMN "plusDiscountApplied" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DailyReport" ADD COLUMN "megaDiscountApplied" INTEGER NOT NULL DEFAULT 0;

UPDATE "DailyReport"
SET
  "lightPlansSold" = CASE
    WHEN "lightPlansSold" = 0 AND "plusPlansSold" = 0 AND "megaPlusPlansSold" = 0
      THEN "plansSold"
    ELSE "lightPlansSold"
  END,
  "newMemberships" = "plansSold";
