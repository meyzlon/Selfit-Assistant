import { DailyReport } from "@prisma/client";

export const LIGHT_PLAN_PRICE = 119.9;
export const PLUS_PLAN_PRICE = 149.9;
export const MEGA_PLUS_PLAN_PRICE = 159.9;
export const LIGHT_MONTHLY_PLAN_PRICE = 179.9;
export const PLUS_MONTHLY_PLAN_PRICE = 199.9;
export const PROMOTIONAL_FIRST_MONTH_PRICE = 29.9;
export const DAY_USE_PRICE = 39.9;
export const GYMPASS_EQUIVALENT_SIGNUPS = 5;
export const GYMPASS_MONTHLY_EQUIVALENT_PRICE = 129.9;

export type RevenueBreakdown = {
  lightPlans: number;
  plusPlans: number;
  megaPlusPlans: number;
  lightMonthlyPlans: number;
  plusMonthlyPlans: number;
  dayUse: number;
  recoveryActions: number;
  total: number;
};

export type Totals = {
  visitsPresential: number;
  whatsappSalesChats: number;
  plansSold: number;
  dayuseSold: number;
  newMemberships: number;
  cancellations: number;
  gympassSignups: number;
  recoveryActionsCount: number;
  recoveryActionsRevenue: number;
  lightPlansSold: number;
  plusPlansSold: number;
  megaPlusPlansSold: number;
  lightMonthlyPlansSold: number;
  plusMonthlyPlansSold: number;
  plusDiscountApplied: number;
  megaDiscountApplied: number;
  totalRevenue: number;
};

type RevenueInput = {
  lightPlansSold: number;
  plusPlansSold: number;
  megaPlusPlansSold: number;
  lightMonthlyPlansSold: number;
  plusMonthlyPlansSold: number;
  plusDiscountApplied: number;
  megaDiscountApplied: number;
  dayuseSold: number;
  promotionalFirstMonthPrice?: number;
  recoveryActionsRevenue?: number;
};

export function calculateRevenueFromInputs(input: RevenueInput): RevenueBreakdown {
  const promotionalFirstMonthPrice = Math.max(
    0,
    input.promotionalFirstMonthPrice ?? PROMOTIONAL_FIRST_MONTH_PRICE,
  );
  const plusAtRegularPrice = Math.max(0, input.plusPlansSold - input.plusDiscountApplied);
  const megaAtRegularPrice = Math.max(
    0,
    input.megaPlusPlansSold - input.megaDiscountApplied,
  );

  const lightPlans = input.lightPlansSold * LIGHT_PLAN_PRICE;
  const plusPlans =
    plusAtRegularPrice * PLUS_PLAN_PRICE +
    input.plusDiscountApplied * promotionalFirstMonthPrice;
  const megaPlusPlans =
    megaAtRegularPrice * MEGA_PLUS_PLAN_PRICE +
    input.megaDiscountApplied * promotionalFirstMonthPrice;
  const lightMonthlyPlans =
    input.lightMonthlyPlansSold * LIGHT_MONTHLY_PLAN_PRICE;
  const plusMonthlyPlans =
    input.plusMonthlyPlansSold * PLUS_MONTHLY_PLAN_PRICE;
  const dayUse = input.dayuseSold * DAY_USE_PRICE;
  const recoveryActions = Math.max(0, input.recoveryActionsRevenue ?? 0);

  return {
    lightPlans: Number(lightPlans.toFixed(2)),
    plusPlans: Number(plusPlans.toFixed(2)),
    megaPlusPlans: Number(megaPlusPlans.toFixed(2)),
    lightMonthlyPlans: Number(lightMonthlyPlans.toFixed(2)),
    plusMonthlyPlans: Number(plusMonthlyPlans.toFixed(2)),
    dayUse: Number(dayUse.toFixed(2)),
    recoveryActions: Number(recoveryActions.toFixed(2)),
    total: Number(
      (
        lightPlans +
        plusPlans +
        megaPlusPlans +
        lightMonthlyPlans +
        plusMonthlyPlans +
        dayUse +
        recoveryActions
      ).toFixed(2),
    ),
  };
}

export function calculateRevenueFromReport(
  report: Pick<
    DailyReport,
    | "lightPlansSold"
    | "plusPlansSold"
    | "megaPlusPlansSold"
    | "lightMonthlyPlansSold"
    | "plusMonthlyPlansSold"
    | "plusDiscountApplied"
    | "megaDiscountApplied"
    | "dayuseSold"
    | "recoveryActionsCount"
    | "recoveryActionUnitValue"
  > & { firstMonthOfferUnitPrice?: number | null },
) {
  const recoveryActionsRevenue =
    report.recoveryActionsCount * report.recoveryActionUnitValue;

  return calculateRevenueFromInputs({
    lightPlansSold: report.lightPlansSold,
    plusPlansSold: report.plusPlansSold,
    megaPlusPlansSold: report.megaPlusPlansSold,
    lightMonthlyPlansSold: report.lightMonthlyPlansSold,
    plusMonthlyPlansSold: report.plusMonthlyPlansSold,
    plusDiscountApplied: report.plusDiscountApplied,
    megaDiscountApplied: report.megaDiscountApplied,
    dayuseSold: report.dayuseSold,
    promotionalFirstMonthPrice:
      report.firstMonthOfferUnitPrice ?? PROMOTIONAL_FIRST_MONTH_PRICE,
    recoveryActionsRevenue,
  });
}

export function zeroTotals(): Totals {
  return {
    visitsPresential: 0,
    whatsappSalesChats: 0,
    plansSold: 0,
    dayuseSold: 0,
    newMemberships: 0,
    cancellations: 0,
    gympassSignups: 0,
    recoveryActionsCount: 0,
    recoveryActionsRevenue: 0,
    lightPlansSold: 0,
    plusPlansSold: 0,
    megaPlusPlansSold: 0,
    lightMonthlyPlansSold: 0,
    plusMonthlyPlansSold: 0,
    plusDiscountApplied: 0,
    megaDiscountApplied: 0,
    totalRevenue: 0,
  };
}

export function sumTotals(
  reports: Array<
    Pick<
      DailyReport,
      | "visitsPresential"
      | "whatsappSalesChats"
      | "plansSold"
      | "dayuseSold"
      | "newMemberships"
      | "cancellations"
      | "gympassSignups"
      | "recoveryActionsCount"
      | "recoveryActionUnitValue"
      | "lightPlansSold"
      | "plusPlansSold"
      | "megaPlusPlansSold"
      | "lightMonthlyPlansSold"
      | "plusMonthlyPlansSold"
      | "plusDiscountApplied"
      | "megaDiscountApplied"
    > & { firstMonthOfferUnitPrice?: number | null }
  >,
): Totals {
  return reports.reduce<Totals>((acc, report) => {
    acc.visitsPresential += report.visitsPresential;
    acc.whatsappSalesChats += report.whatsappSalesChats;
    acc.plansSold += report.plansSold;
    acc.dayuseSold += report.dayuseSold;
    acc.newMemberships += report.newMemberships;
    acc.cancellations += report.cancellations;
    acc.gympassSignups += report.gympassSignups;
    acc.recoveryActionsCount += report.recoveryActionsCount;
    acc.recoveryActionsRevenue +=
      report.recoveryActionsCount * report.recoveryActionUnitValue;
    acc.lightPlansSold += report.lightPlansSold;
    acc.plusPlansSold += report.plusPlansSold;
    acc.megaPlusPlansSold += report.megaPlusPlansSold;
    acc.lightMonthlyPlansSold += report.lightMonthlyPlansSold;
    acc.plusMonthlyPlansSold += report.plusMonthlyPlansSold;
    acc.plusDiscountApplied += report.plusDiscountApplied;
    acc.megaDiscountApplied += report.megaDiscountApplied;
    acc.totalRevenue += calculateRevenueFromReport(report).total;
    return acc;
  }, zeroTotals());
}

export function conversionRate(totals: Totals) {
  const denominator = Math.max(
    1,
    totals.visitsPresential + totals.whatsappSalesChats,
  );
  return totals.plansSold / denominator;
}

export function toPercentage(value: number) {
  return Number((value * 100).toFixed(2));
}

export function calculateGympassEquivalentRevenue(gympassSignups: number) {
  return Number(
    (
      (Math.max(0, gympassSignups) / GYMPASS_EQUIVALENT_SIGNUPS) *
      GYMPASS_MONTHLY_EQUIVALENT_PRICE
    ).toFixed(2),
  );
}
