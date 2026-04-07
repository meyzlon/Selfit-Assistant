import { UserRole } from "@prisma/client";

import {
  addDaysUtc,
  formatDateKey,
  formatMonthKey,
  getTodayKeyInSaoPaulo,
  getMonthBounds,
  getWeekBounds,
  parseDateKey,
} from "@/lib/date-utils";
import { db } from "@/lib/db";
import { RECOVERY_SETTINGS_SINGLETON_ID } from "@/lib/recovery-settings";
import {
  LIGHT_PLAN_PRICE,
  MEGA_PLUS_PLAN_PRICE,
  PLUS_PLAN_PRICE,
} from "@/lib/metrics";

type Viewer = {
  id: string;
  role: UserRole;
};

type ProjectionPoint = {
  date: string;
  recurringSales: number;
  cancellations: number;
  recoveryActionsCount: number;
  recoveryActionsRevenue: number;
  grossRecurringRevenue: number;
  projectedCancellationImpact: number;
  projectedRecurringRevenue: number;
  projectedNetRevenueWithRecovery: number;
  projectedNetCancellationImpact: number;
  salesTarget: number | null;
};

type RecoveryChartPoint = {
  date: string;
  recoveredActions: number;
  recoveredAmount: number;
  cumulativeRecoveredActions: number;
  cumulativeRecoveredAmount: number;
  estimatedBaseDebtors: number;
  estimatedRemainingDebtors: number;
  estimatedRemainingPotential: number;
  basePotentialAmount: number;
};

type RecurrenceProjectionResult = {
  period: "week" | "month";
  startDateKey: string;
  endDateKey: string;
  daysInPeriod: number;
  monthKey: string;
  monthlySalesTarget: number | null;
  salesTarget: number | null;
  dailySalesTarget: number | null;
  salesPacePerDay: number;
  projectedSalesAtCurrentPace: number;
  elapsedDaysForPace: number;
  cancellationRatePercent: number;
  averageRecurringTicket: number;
  totals: {
    recurringSales: number;
    cancellations: number;
    recoveryActionsCount: number;
    recoveryActionsRevenue: number;
    grossRecurringRevenue: number;
    projectedCancellationImpact: number;
    projectedRecurringRevenue: number;
    projectedNetRevenueWithRecovery: number;
    projectedNetCancellationImpact: number;
  };
  averageDailyProjectedRevenue: number;
  averageDailyProjectedNetRevenue: number;
  nextWindowMultiplier: number;
  nextWindowLabel: string;
  nextWindowProjectedRevenue: number;
  nextWindowProjectedNetRevenue: number;
  chart: ProjectionPoint[];
  recoveryOverview: {
    debtorStudentsCount: number;
    recoveryActionValue: number;
    currentPotentialAmount: number;
    recoveredActionsAllTime: number;
    recoveredAmountAllTime: number;
    recoveredActionsInPeriod: number;
    recoveredAmountInPeriod: number;
    estimatedBaseDebtors: number;
    basePotentialAmount: number;
    updatedAt: string;
  };
  recoveryChart: RecoveryChartPoint[];
};

function buildScopedWhere(viewer: Viewer) {
  if (viewer.role === UserRole.ADMIN) {
    return {};
  }
  return { userId: viewer.id };
}

function toMoney(value: number) {
  return Number(value.toFixed(2));
}

function countInclusiveDays(start: Date, end: Date) {
  if (start > end) return 0;
  return Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

function buildDailyMap(start: Date, end: Date) {
  const map = new Map<
    string,
    {
      date: string;
      recurringSales: number;
      cancellations: number;
      recoveryActionsCount: number;
      recoveryActionsRevenue: number;
      grossRecurringRevenue: number;
    }
  >();

  for (let cursor = start; cursor <= end; cursor = addDaysUtc(cursor, 1)) {
    const key = formatDateKey(cursor);
    map.set(key, {
      date: key,
      recurringSales: 0,
      cancellations: 0,
      recoveryActionsCount: 0,
      recoveryActionsRevenue: 0,
      grossRecurringRevenue: 0,
    });
  }

  return map;
}

async function buildProjectionByRange(
  viewer: Viewer,
  range: { start: Date; end: Date },
  period: "week" | "month",
  targetMonthKey: string,
): Promise<RecurrenceProjectionResult> {
  const scopedWhere = buildScopedWhere(viewer);
  const reports = await db.dailyReport.findMany({
    where: {
      ...scopedWhere,
      date: {
        gte: range.start,
        lte: range.end,
      },
    },
    orderBy: { date: "asc" },
  });

  const byDay = buildDailyMap(range.start, range.end);
  const daysInPeriod = byDay.size;
  const monthBounds = getMonthBounds(targetMonthKey);
  const today = parseDateKey(getTodayKeyInSaoPaulo());
  const monthTarget = await db.monthlyTarget.findUnique({
    where: { month: targetMonthKey },
    select: { targetPlansSold: true },
  });
  const recoverySettings = await db.recoverySettings.upsert({
    where: { id: RECOVERY_SETTINGS_SINGLETON_ID },
    update: {},
    create: { id: RECOVERY_SETTINGS_SINGLETON_ID },
    select: {
      debtorStudentsCount: true,
      recoveryActionValue: true,
      updatedAt: true,
    },
  });
  const allRecoveryReports = await db.dailyReport.findMany({
    where: {
      ...scopedWhere,
      recoveryActionsCount: { gt: 0 },
    },
    select: {
      date: true,
      recoveryActionsCount: true,
      recoveryActionUnitValue: true,
    },
    orderBy: { date: "asc" },
  });
  const monthlySalesTarget =
    monthTarget?.targetPlansSold != null ? monthTarget.targetPlansSold : null;
  const salesTarget =
    monthlySalesTarget != null
      ? period === "month"
        ? monthlySalesTarget
        : Math.ceil(monthlySalesTarget / 4)
      : null;
  const dailySalesTarget =
    salesTarget != null
      ? Math.ceil(salesTarget / Math.max(1, daysInPeriod))
      : null;

  let recurringSales = 0;
  let cancellations = 0;
  let recoveryActionsCount = 0;
  let recoveryActionsRevenue = 0;
  let grossRecurringRevenue = 0;
  const recoveredActionsInPeriod = reports.reduce(
    (acc, report) => acc + report.recoveryActionsCount,
    0,
  );
  const recoveredAmountInPeriod = reports.reduce(
    (acc, report) =>
      acc + report.recoveryActionsCount * report.recoveryActionUnitValue,
    0,
  );

  for (const report of reports) {
    const dayKey = formatDateKey(report.date);
    const current = byDay.get(dayKey);
    if (!current) continue;

    const recurringSalesOfDay =
      report.lightPlansSold + report.plusPlansSold + report.megaPlusPlansSold;
    const recurringRevenueOfDay =
      report.lightPlansSold * LIGHT_PLAN_PRICE +
      report.plusPlansSold * PLUS_PLAN_PRICE +
      report.megaPlusPlansSold * MEGA_PLUS_PLAN_PRICE;
    const recoveryActionsRevenueOfDay =
      report.recoveryActionsCount * report.recoveryActionUnitValue;

    current.recurringSales += recurringSalesOfDay;
    current.cancellations += report.cancellations;
    current.recoveryActionsCount += report.recoveryActionsCount;
    current.recoveryActionsRevenue += recoveryActionsRevenueOfDay;
    current.grossRecurringRevenue += recurringRevenueOfDay;

    recurringSales += recurringSalesOfDay;
    cancellations += report.cancellations;
    recoveryActionsCount += report.recoveryActionsCount;
    recoveryActionsRevenue += recoveryActionsRevenueOfDay;
    grossRecurringRevenue += recurringRevenueOfDay;
  }

  const paceEnd = today > range.end ? range.end : today;
  const paceReports =
    paceEnd >= monthBounds.start
      ? await db.dailyReport.findMany({
          where: {
            ...scopedWhere,
            date: {
              gte: monthBounds.start,
              lte: paceEnd,
            },
          },
          select: {
            lightPlansSold: true,
            plusPlansSold: true,
            megaPlusPlansSold: true,
            cancellations: true,
          },
        })
      : [];
  const paceRecurringSales = paceReports.reduce(
    (acc, report) =>
      acc + report.lightPlansSold + report.plusPlansSold + report.megaPlusPlansSold,
    0,
  );
  const paceCancellations = paceReports.reduce(
    (acc, report) => acc + report.cancellations,
    0,
  );
  const paceGrossRecurringRevenue = paceReports.reduce(
    (acc, report) =>
      acc +
      report.lightPlansSold * LIGHT_PLAN_PRICE +
      report.plusPlansSold * PLUS_PLAN_PRICE +
      report.megaPlusPlansSold * MEGA_PLUS_PLAN_PRICE,
    0,
  );
  const elapsedDaysForPace =
    paceEnd >= monthBounds.start ? countInclusiveDays(monthBounds.start, paceEnd) : 0;
  const salesPacePerDay =
    elapsedDaysForPace > 0 ? paceRecurringSales / elapsedDaysForPace : 0;
  const projectedSalesAtCurrentPace = Math.round(salesPacePerDay * daysInPeriod);

  const referenceRecurringSales = recurringSales > 0 ? recurringSales : paceRecurringSales;
  const referenceCancellations = recurringSales > 0 ? cancellations : paceCancellations;
  const referenceGrossRecurringRevenue =
    recurringSales > 0 ? grossRecurringRevenue : paceGrossRecurringRevenue;
  const cancellationRate = Math.min(
    1,
    referenceCancellations / Math.max(1, referenceRecurringSales),
  );
  const averageRecurringTicket =
    referenceRecurringSales > 0
      ? referenceGrossRecurringRevenue / referenceRecurringSales
      : (LIGHT_PLAN_PRICE + PLUS_PLAN_PRICE + MEGA_PLUS_PLAN_PRICE) / 3;

  const chart = [...byDay.values()]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((point) => {
      const projectedCancellationImpact =
        point.recurringSales * cancellationRate * averageRecurringTicket;
      const projectedRecurringRevenue = Math.max(
        0,
        point.grossRecurringRevenue - projectedCancellationImpact,
      );
      const projectedNetRevenueWithRecovery =
        projectedRecurringRevenue + point.recoveryActionsRevenue;
      const projectedNetCancellationImpact = Math.max(
        0,
        projectedCancellationImpact - point.recoveryActionsRevenue,
      );

      return {
        date: point.date,
        recurringSales: point.recurringSales,
        cancellations: point.cancellations,
        recoveryActionsCount: point.recoveryActionsCount,
        recoveryActionsRevenue: toMoney(point.recoveryActionsRevenue),
        grossRecurringRevenue: toMoney(point.grossRecurringRevenue),
        projectedCancellationImpact: toMoney(projectedCancellationImpact),
        projectedRecurringRevenue: toMoney(projectedRecurringRevenue),
        projectedNetRevenueWithRecovery: toMoney(projectedNetRevenueWithRecovery),
        projectedNetCancellationImpact: toMoney(projectedNetCancellationImpact),
        salesTarget,
      };
    });

  const projectedCancellationImpact = chart.reduce(
    (acc, point) => acc + point.projectedCancellationImpact,
    0,
  );
  const projectedRecurringRevenue = chart.reduce(
    (acc, point) => acc + point.projectedRecurringRevenue,
    0,
  );
  const projectedNetRevenueWithRecovery = chart.reduce(
    (acc, point) => acc + point.projectedNetRevenueWithRecovery,
    0,
  );
  const projectedNetCancellationImpact = Math.max(
    0,
    projectedCancellationImpact - recoveryActionsRevenue,
  );

  const recoveredActionsAllTime = allRecoveryReports.reduce(
    (acc, report) => acc + report.recoveryActionsCount,
    0,
  );
  const recoveredAmountAllTime = allRecoveryReports.reduce(
    (acc, report) =>
      acc + report.recoveryActionsCount * report.recoveryActionUnitValue,
    0,
  );
  const recoveredActionsBeforePeriod = allRecoveryReports
    .filter((report) => report.date < range.start)
    .reduce((acc, report) => acc + report.recoveryActionsCount, 0);
  const recoveredAmountBeforePeriod = allRecoveryReports
    .filter((report) => report.date < range.start)
    .reduce(
      (acc, report) =>
        acc + report.recoveryActionsCount * report.recoveryActionUnitValue,
      0,
    );

  const estimatedBaseDebtors =
    recoverySettings.debtorStudentsCount + recoveredActionsAllTime;
  const basePotentialAmount =
    estimatedBaseDebtors * recoverySettings.recoveryActionValue;
  const currentPotentialAmount =
    recoverySettings.debtorStudentsCount * recoverySettings.recoveryActionValue;

  let cumulativeRecoveredActions = recoveredActionsBeforePeriod;
  let cumulativeRecoveredAmount = recoveredAmountBeforePeriod;
  const recoveryChart = chart.map((point) => {
    cumulativeRecoveredActions += point.recoveryActionsCount;
    cumulativeRecoveredAmount += point.recoveryActionsRevenue;

    const estimatedRemainingDebtors = Math.max(
      0,
      estimatedBaseDebtors - cumulativeRecoveredActions,
    );
    const estimatedRemainingPotential = Math.max(
      0,
      basePotentialAmount - cumulativeRecoveredAmount,
    );

    return {
      date: point.date,
      recoveredActions: point.recoveryActionsCount,
      recoveredAmount: point.recoveryActionsRevenue,
      cumulativeRecoveredActions,
      cumulativeRecoveredAmount: toMoney(cumulativeRecoveredAmount),
      estimatedBaseDebtors,
      estimatedRemainingDebtors,
      estimatedRemainingPotential: toMoney(estimatedRemainingPotential),
      basePotentialAmount: toMoney(basePotentialAmount),
    };
  });

  const averageDailyProjectedRevenue = projectedRecurringRevenue / Math.max(1, daysInPeriod);
  const averageDailyProjectedNetRevenue =
    projectedNetRevenueWithRecovery / Math.max(1, daysInPeriod);
  const nextWindowMultiplier = period === "week" ? 4 : 3;
  const nextWindowLabel =
    period === "week" ? "Projeção para 4 semanas" : "Projeção para 3 meses";

  return {
    period,
    startDateKey: formatDateKey(range.start),
    endDateKey: formatDateKey(range.end),
    daysInPeriod,
    monthKey: targetMonthKey,
    monthlySalesTarget,
    salesTarget,
    dailySalesTarget,
    salesPacePerDay: Number(salesPacePerDay.toFixed(2)),
    projectedSalesAtCurrentPace,
    elapsedDaysForPace,
    cancellationRatePercent: Number((cancellationRate * 100).toFixed(2)),
    averageRecurringTicket: toMoney(averageRecurringTicket),
    totals: {
      recurringSales,
      cancellations,
      recoveryActionsCount,
      recoveryActionsRevenue: toMoney(recoveryActionsRevenue),
      grossRecurringRevenue: toMoney(grossRecurringRevenue),
      projectedCancellationImpact: toMoney(projectedCancellationImpact),
      projectedRecurringRevenue: toMoney(projectedRecurringRevenue),
      projectedNetRevenueWithRecovery: toMoney(projectedNetRevenueWithRecovery),
      projectedNetCancellationImpact: toMoney(projectedNetCancellationImpact),
    },
    averageDailyProjectedRevenue: toMoney(averageDailyProjectedRevenue),
    averageDailyProjectedNetRevenue: toMoney(averageDailyProjectedNetRevenue),
    nextWindowMultiplier,
    nextWindowLabel,
    nextWindowProjectedRevenue: toMoney(
      projectedRecurringRevenue * nextWindowMultiplier,
    ),
    nextWindowProjectedNetRevenue: toMoney(
      projectedNetRevenueWithRecovery * nextWindowMultiplier,
    ),
    chart,
    recoveryOverview: {
      debtorStudentsCount: recoverySettings.debtorStudentsCount,
      recoveryActionValue: recoverySettings.recoveryActionValue,
      currentPotentialAmount: toMoney(currentPotentialAmount),
      recoveredActionsAllTime,
      recoveredAmountAllTime: toMoney(recoveredAmountAllTime),
      recoveredActionsInPeriod,
      recoveredAmountInPeriod: toMoney(recoveredAmountInPeriod),
      estimatedBaseDebtors,
      basePotentialAmount: toMoney(basePotentialAmount),
      updatedAt: recoverySettings.updatedAt.toISOString(),
    },
    recoveryChart,
  };
}

export async function getWeeklyRecurrenceProjection(
  viewer: Viewer,
  dateKey: string,
) {
  const bounds = getWeekBounds(dateKey);
  const targetMonthKey = formatMonthKey(parseDateKey(dateKey));
  return buildProjectionByRange(
    viewer,
    { start: bounds.start, end: bounds.end },
    "week",
    targetMonthKey,
  );
}

export async function getMonthlyRecurrenceProjection(
  viewer: Viewer,
  monthKey: string,
) {
  const bounds = getMonthBounds(monthKey);
  return buildProjectionByRange(
    viewer,
    { start: bounds.start, end: bounds.end },
    "month",
    monthKey,
  );
}
