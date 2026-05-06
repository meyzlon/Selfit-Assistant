import { UserRole } from "@prisma/client";

import { formatDateKey, getMonthBounds, parseDateKey } from "@/lib/date-utils";
import { db } from "@/lib/db";
import { calculateRevenueFromReport, sumTotals } from "@/lib/metrics";

type Viewer = {
  id: string;
  role: UserRole;
};

type ReportRange = {
  startDateKey?: string;
  endDateKey?: string;
};

function buildScopedWhere(viewer: Viewer) {
  if (viewer.role === UserRole.ADMIN) {
    return {};
  }
  return { userId: viewer.id };
}

export async function getDetailedReportByRange(viewer: Viewer, range: ReportRange) {
  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (range.startDateKey) {
    dateFilter.gte = parseDateKey(range.startDateKey);
  }
  if (range.endDateKey) {
    dateFilter.lte = parseDateKey(range.endDateKey);
  }

  const reports = await db.dailyReport.findMany({
    where: {
      ...buildScopedWhere(viewer),
      ...(Object.keys(dateFilter).length ? { date: dateFilter } : {}),
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: [{ date: "asc" }, { user: { name: "asc" } }],
  });

  const totals = sumTotals(reports);

  const rankingMap = new Map<
    string,
    {
      userId: string;
      name: string;
      plansSold: number;
      totalRevenue: number;
      cancellations: number;
    }
  >();

  for (const report of reports) {
    const current = rankingMap.get(report.userId) ?? {
      userId: report.userId,
      name: report.user.name,
      plansSold: 0,
      totalRevenue: 0,
      cancellations: 0,
    };

    current.plansSold += report.plansSold;
    current.totalRevenue += calculateRevenueFromReport(report).total;
    current.cancellations += report.cancellations;
    rankingMap.set(report.userId, current);
  }

  return {
    rows: reports.map((report) => {
      const revenue = calculateRevenueFromReport(report);
      return {
        id: report.id,
        date: formatDateKey(report.date),
        collaborator: report.user.name,
        email: report.user.email,
        visitsPresential: report.visitsPresential,
        whatsappSalesChats: report.whatsappSalesChats,
        lightPlansSold: report.lightPlansSold,
        plusPlansSold: report.plusPlansSold,
        megaPlusPlansSold: report.megaPlusPlansSold,
        lightMonthlyPlansSold: report.lightMonthlyPlansSold,
        plusMonthlyPlansSold: report.plusMonthlyPlansSold,
        plusDiscountApplied: report.plusDiscountApplied,
        megaDiscountApplied: report.megaDiscountApplied,
        firstMonthOfferUnitPrice: report.firstMonthOfferUnitPrice,
        plansSold: report.plansSold,
        dayuseSold: report.dayuseSold,
        cancellations: report.cancellations,
        gympassSignups: report.gympassSignups,
        recoveryActionsCount: report.recoveryActionsCount,
        recoveryActionUnitValue: report.recoveryActionUnitValue,
        recoveryActionsRevenue: Number(
          (report.recoveryActionsCount * report.recoveryActionUnitValue).toFixed(2),
        ),
        totalRevenue: revenue.total,
        notes: report.notes ?? "",
      };
    }),
    totals: {
      ...totals,
      totalRevenue: Number(totals.totalRevenue.toFixed(2)),
    },
    ranking: [...rankingMap.values()]
      .sort((a, b) => b.plansSold - a.plansSold)
      .map((item) => ({
        ...item,
        totalRevenue: Number(item.totalRevenue.toFixed(2)),
      })),
  };
}

export async function getMonthlyDetailedReport(viewer: Viewer, monthKey: string) {
  const { start, end } = getMonthBounds(monthKey);
  return getDetailedReportByRange(viewer, {
    startDateKey: formatDateKey(start),
    endDateKey: formatDateKey(end),
  });
}
