import { UserRole } from "@prisma/client";

import {
  addDaysUtc,
  formatDateKey,
  formatMonthKey,
  getMonthBounds,
  getPreviousMonthKey,
  getTodayKeyInSaoPaulo,
  getWeekBounds,
  parseDateKey,
} from "@/lib/date-utils";
import { db } from "@/lib/db";
import {
  calculateRevenueFromReport,
  conversionRate,
  sumTotals,
  toPercentage,
  zeroTotals,
} from "@/lib/metrics";

type Viewer = {
  id: string;
  role: UserRole;
};

function buildScopedWhere(viewer: Viewer) {
  if (viewer.role === UserRole.ADMIN) {
    return {};
  }

  return { userId: viewer.id };
}

function compareMonthKeys(a: string, b: string) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function countInclusiveDays(start: Date, end: Date) {
  if (start > end) return 0;
  return Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

function sumPlans(reports: { plansSold: number }[]) {
  return reports.reduce((acc, report) => acc + report.plansSold, 0);
}

function buildWeeklyRanking(
  reports: {
    userId: string;
    plansSold: number;
    lightPlansSold: number;
    plusPlansSold: number;
    megaPlusPlansSold: number;
    lightMonthlyPlansSold: number;
    plusMonthlyPlansSold: number;
    plusDiscountApplied: number;
    megaDiscountApplied: number;
    dayuseSold: number;
    recoveryActionsCount: number;
    recoveryActionUnitValue: number;
    user: { name: string };
  }[],
) {
  const perUser = new Map<
    string,
    { userId: string; name: string; plansSold: number; totalRevenue: number }
  >();

  for (const report of reports) {
    const current = perUser.get(report.userId) ?? {
      userId: report.userId,
      name: report.user.name,
      plansSold: 0,
      totalRevenue: 0,
    };

    current.plansSold += report.plansSold;
    current.totalRevenue += calculateRevenueFromReport(report).total;
    perUser.set(report.userId, current);
  }

  return [...perUser.values()].sort((a, b) => b.plansSold - a.plansSold);
}

export async function getDailyDashboard(viewer: Viewer, dateKey: string) {
  const date = parseDateKey(dateKey);
  const where = { ...buildScopedWhere(viewer), date };

  const reports = await db.dailyReport.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: [{ plansSold: "desc" }, { user: { name: "asc" } }],
  });

  const totals = sumTotals(reports);
  const monthKey = formatMonthKey(date);
  const monthTarget = await db.monthlyTarget.findUnique({
    where: { month: monthKey },
    select: { targetPlansSold: true },
  });

  let targetGuide: {
    monthKey: string;
    targetPlansSold: number;
    soldUntilDate: number;
    remainingToTarget: number;
    remainingDaysIncludingDate: number;
    suggestedDailyTarget: number;
  } | null = null;

  if (monthTarget?.targetPlansSold != null) {
    const monthBounds = getMonthBounds(monthKey);
    const monthToDateReports = await db.dailyReport.findMany({
      where: {
        ...buildScopedWhere(viewer),
        date: {
          gte: monthBounds.start,
          lte: date,
        },
      },
      select: { plansSold: true },
    });

    const soldUntilDate = sumPlans(monthToDateReports);
    const remainingToTarget = Math.max(0, monthTarget.targetPlansSold - soldUntilDate);
    const remainingDaysIncludingDate = Math.max(1, countInclusiveDays(date, monthBounds.end));
    const suggestedDailyTarget = Math.ceil(
      remainingToTarget / remainingDaysIncludingDate,
    );

    targetGuide = {
      monthKey,
      targetPlansSold: monthTarget.targetPlansSold,
      soldUntilDate,
      remainingToTarget,
      remainingDaysIncludingDate,
      suggestedDailyTarget,
    };
  }

  return {
    dateKey,
    totals,
    conversionRate: toPercentage(conversionRate(totals)),
    targetGuide,
    ranking: reports.map((report, index) => ({
      position: index + 1,
      userId: report.userId,
      name: report.user.name,
      plansSold: report.plansSold,
      cancellations: report.cancellations,
      totalRevenue: calculateRevenueFromReport(report).total,
    })),
  };
}

export async function getWeeklyDashboard(viewer: Viewer, dateKey: string) {
  const { start, end } = getWeekBounds(dateKey);
  const where = {
    ...buildScopedWhere(viewer),
    date: {
      gte: start,
      lte: end,
    },
  };

  const reports = await db.dailyReport.findMany({
    where,
    include: {
      user: {
        select: { id: true, name: true },
      },
    },
  });

  const totals = sumTotals(reports);
  const ranking = buildWeeklyRanking(reports);
  const monthKey = formatMonthKey(parseDateKey(dateKey));
  const monthTarget = await db.monthlyTarget.findUnique({
    where: { month: monthKey },
    select: { targetPlansSold: true },
  });

  let targetGuide: {
    monthKey: string;
    targetPlansSold: number;
    weekPlansSoldInMonth: number;
    suggestedWeekTarget: number;
    missingForThisWeek: number;
    remainingToTarget: number;
  } | null = null;

  if (monthTarget?.targetPlansSold != null) {
    const monthBounds = getMonthBounds(monthKey);
    const effectiveWeekStart = start < monthBounds.start ? monthBounds.start : start;
    const effectiveWeekEnd = end > monthBounds.end ? monthBounds.end : end;

    const beforeWeekStartEnd = addDaysUtc(effectiveWeekStart, -1);
    const monthBeforeWeekReports =
      beforeWeekStartEnd >= monthBounds.start
        ? await db.dailyReport.findMany({
            where: {
              ...buildScopedWhere(viewer),
              date: {
                gte: monthBounds.start,
                lte: beforeWeekStartEnd,
              },
            },
            select: { plansSold: true },
          })
        : [];

    const soldBeforeWeekStart = sumPlans(monthBeforeWeekReports);
    const remainingAtWeekStart = Math.max(
      0,
      monthTarget.targetPlansSold - soldBeforeWeekStart,
    );
    const remainingDaysFromWeekStart = Math.max(
      1,
      countInclusiveDays(effectiveWeekStart, monthBounds.end),
    );
    const weekDaysInMonth = Math.max(1, countInclusiveDays(effectiveWeekStart, effectiveWeekEnd));
    const suggestedWeekTarget = Math.ceil(
      (remainingAtWeekStart / remainingDaysFromWeekStart) * weekDaysInMonth,
    );

    const weekPlansSoldInMonth = sumPlans(
      reports
        .filter(
          (report) => report.date >= effectiveWeekStart && report.date <= effectiveWeekEnd,
        )
        .map((report) => ({ plansSold: report.plansSold })),
    );

    const missingForThisWeek = Math.max(0, suggestedWeekTarget - weekPlansSoldInMonth);
    const soldUntilWeekEnd = soldBeforeWeekStart + weekPlansSoldInMonth;
    const remainingToTarget = Math.max(0, monthTarget.targetPlansSold - soldUntilWeekEnd);

    targetGuide = {
      monthKey,
      targetPlansSold: monthTarget.targetPlansSold,
      weekPlansSoldInMonth,
      suggestedWeekTarget,
      missingForThisWeek,
      remainingToTarget,
    };
  }

  const trendEnd = parseDateKey(dateKey);
  const trendStart = addDaysUtc(trendEnd, -13);
  const trendReports = await db.dailyReport.findMany({
    where: {
      ...buildScopedWhere(viewer),
      date: {
        gte: trendStart,
        lte: trendEnd,
      },
    },
    orderBy: { date: "asc" },
  });

  const trendMap = new Map<
    string,
    { date: string; plansSold: number; cancellations: number; totalRevenue: number }
  >();

  for (let cursor = trendStart; cursor <= trendEnd; cursor = addDaysUtc(cursor, 1)) {
    const key = formatDateKey(cursor);
    trendMap.set(key, {
      date: key,
      plansSold: 0,
      cancellations: 0,
      totalRevenue: 0,
    });
  }

  for (const report of trendReports) {
    const key = formatDateKey(report.date);
    const current = trendMap.get(key);
    if (!current) continue;
    current.plansSold += report.plansSold;
    current.cancellations += report.cancellations;
    current.totalRevenue += calculateRevenueFromReport(report).total;
  }

  return {
    dateKey,
    weekStart: formatDateKey(start),
    weekEnd: formatDateKey(end),
    totals,
    conversionRate: toPercentage(conversionRate(totals)),
    targetGuide,
    ranking: ranking.map((item) => ({
      ...item,
      totalRevenue: Number(item.totalRevenue.toFixed(2)),
    })),
    trend: [...trendMap.values()].map((item) => ({
      ...item,
      totalRevenue: Number(item.totalRevenue.toFixed(2)),
    })),
  };
}

export async function getMonthlyDashboard(viewer: Viewer, monthKey: string) {
  const { start, end, daysInMonth } = getMonthBounds(monthKey);
  const currentMonthReports = await db.dailyReport.findMany({
    where: {
      ...buildScopedWhere(viewer),
      date: {
        gte: start,
        lte: end,
      },
    },
    orderBy: { date: "asc" },
  });

  const totals = sumTotals(currentMonthReports);

  const target = await db.monthlyTarget.findUnique({
    where: { month: monthKey },
  });

  const today = parseDateKey(getTodayKeyInSaoPaulo());
  const todayMonthKey = formatMonthKey(today);
  let daysElapsed = 1;
  if (compareMonthKeys(monthKey, todayMonthKey) < 0) {
    daysElapsed = daysInMonth;
  } else if (compareMonthKeys(monthKey, todayMonthKey) === 0) {
    daysElapsed = today.getUTCDate();
  }

  const dailyAverage = totals.plansSold / Math.max(1, daysElapsed);
  const projection = dailyAverage * daysInMonth;

  let projectionStatus: "SEM_META" | "META_EM_RISCO" | "NO_CAMINHO" | "ACIMA_DA_META" =
    "SEM_META";
  if (target?.targetPlansSold != null) {
    if (projection >= target.targetPlansSold * 1.05) {
      projectionStatus = "ACIMA_DA_META";
    } else if (projection >= target.targetPlansSold) {
      projectionStatus = "NO_CAMINHO";
    } else {
      projectionStatus = "META_EM_RISCO";
    }
  }

  const previousMonthKey = getPreviousMonthKey(monthKey);
  const previousBounds = getMonthBounds(previousMonthKey);
  const previousMonthReports = await db.dailyReport.findMany({
    where: {
      ...buildScopedWhere(viewer),
      date: {
        gte: previousBounds.start,
        lte: previousBounds.end,
      },
    },
  });

  const previousTotals = sumTotals(previousMonthReports);

  const trendMap = new Map<
    string,
    { date: string; plansSold: number; cancellations: number; totalRevenue: number }
  >();

  for (let cursor = start; cursor <= end; cursor = addDaysUtc(cursor, 1)) {
    const key = formatDateKey(cursor);
    trendMap.set(key, {
      date: key,
      plansSold: 0,
      cancellations: 0,
      totalRevenue: 0,
    });
  }

  for (const report of currentMonthReports) {
    const key = formatDateKey(report.date);
    const current = trendMap.get(key);
    if (!current) continue;
    current.plansSold += report.plansSold;
    current.cancellations += report.cancellations;
    current.totalRevenue += calculateRevenueFromReport(report).total;
  }

  const progressPercent = target?.targetPlansSold
    ? Number(((totals.plansSold / target.targetPlansSold) * 100).toFixed(2))
    : null;

  const estimatedRevenue =
    target?.averagePlanTicket != null
      ? Number((totals.plansSold * target.averagePlanTicket).toFixed(2))
      : null;

  const remainingToTarget =
    target?.targetPlansSold != null
      ? Math.max(0, target.targetPlansSold - totals.plansSold)
      : null;

  let requiredPerDayToHitTarget: number | null = null;
  if (remainingToTarget != null) {
    const remainingDays =
      compareMonthKeys(monthKey, todayMonthKey) < 0
        ? 0
        : compareMonthKeys(monthKey, todayMonthKey) === 0
          ? Math.max(1, daysInMonth - today.getUTCDate() + 1)
          : daysInMonth;

    requiredPerDayToHitTarget =
      remainingDays > 0
        ? Number((remainingToTarget / remainingDays).toFixed(2))
        : Number(remainingToTarget.toFixed(2));
  }

  return {
    monthKey,
    totals: {
      ...totals,
      totalRevenue: Number(totals.totalRevenue.toFixed(2)),
    },
    conversionRate: toPercentage(conversionRate(totals)),
    target,
    progressPercent,
    daysElapsed,
    daysInMonth,
    dailyAverage: Number(dailyAverage.toFixed(2)),
    projection: Number(projection.toFixed(2)),
    projectionStatus,
    remainingToTarget,
    requiredPerDayToHitTarget,
    previousMonthKey,
    comparison: {
      current: {
        plansSold: totals.plansSold,
        cancellations: totals.cancellations,
        gympassSignups: totals.gympassSignups,
        recoveryActionsCount: totals.recoveryActionsCount,
        recoveryActionsRevenue: Number(totals.recoveryActionsRevenue.toFixed(2)),
        totalRevenue: Number(totals.totalRevenue.toFixed(2)),
      },
      previous: previousMonthReports.length
        ? {
            plansSold: previousTotals.plansSold,
            cancellations: previousTotals.cancellations,
            gympassSignups: previousTotals.gympassSignups,
            recoveryActionsCount: previousTotals.recoveryActionsCount,
            recoveryActionsRevenue: Number(
              previousTotals.recoveryActionsRevenue.toFixed(2),
            ),
            totalRevenue: Number(previousTotals.totalRevenue.toFixed(2)),
          }
        : {
            plansSold: zeroTotals().plansSold,
            cancellations: zeroTotals().cancellations,
            gympassSignups: zeroTotals().gympassSignups,
            recoveryActionsCount: zeroTotals().recoveryActionsCount,
            recoveryActionsRevenue: zeroTotals().recoveryActionsRevenue,
            totalRevenue: zeroTotals().totalRevenue,
          },
    },
    trend: [...trendMap.values()].map((item) => ({
      ...item,
      totalRevenue: Number(item.totalRevenue.toFixed(2)),
    })),
    estimatedRevenue,
  };
}
