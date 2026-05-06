import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { badRequest, forbidden, unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import {
  getMonthBounds,
  getTodayKeyInSaoPaulo,
  parseDateKey,
} from "@/lib/date-utils";
import { db } from "@/lib/db";
import { getOrCreateSalesSettings } from "@/lib/sales-settings";
import { dailyReportSchema } from "@/lib/schemas/daily-report";

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date");
  const month = searchParams.get("month");
  const requestedUserId = searchParams.get("userId");
  const scopedUserId =
    session.role === UserRole.ADMIN ? requestedUserId : session.id;

  if (date) {
    let parsedDate: Date;
    try {
      parsedDate = parseDateKey(date);
    } catch {
      return badRequest("Data invalida. Use date=YYYY-MM-DD.");
    }

    if (scopedUserId) {
      const report = await db.dailyReport.findUnique({
        where: {
          userId_date: {
            userId: scopedUserId,
            date: parsedDate,
          },
        },
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      return NextResponse.json({ report });
    }

    const reports = await db.dailyReport.findMany({
      where: { date: parsedDate },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: [{ plansSold: "desc" }, { user: { name: "asc" } }],
    });

    return NextResponse.json({ reports });
  }

  if (month) {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return badRequest("Mes invalido. Use month=YYYY-MM.");
    }
    const { start, end } = getMonthBounds(month);

    const reports = await db.dailyReport.findMany({
      where: {
        ...(scopedUserId ? { userId: scopedUserId } : {}),
        date: {
          gte: start,
          lte: end,
        },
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

    return NextResponse.json({ reports });
  }

  return badRequest("Informe date=YYYY-MM-DD ou month=YYYY-MM.");
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const body = await request.json().catch(() => null);
  const parsed = dailyReportSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message ?? "Dados invalidos.");
  }

  const data = parsed.data;
  const targetUserId =
    session.role === UserRole.ADMIN ? data.userId ?? session.id : session.id;

  if (!targetUserId) {
    return badRequest("Selecione o colaborador.");
  }

  if (session.role !== UserRole.ADMIN && data.date !== getTodayKeyInSaoPaulo()) {
    return forbidden("Colaborador pode criar/editar apenas registro do dia atual.");
  }

  const plusDiscountApplied = data.plusFirstMonthOffer ? data.plusPlansSold : 0;
  const megaDiscountApplied = data.megaFirstMonthOffer ? data.megaPlusPlansSold : 0;
  const plansSold =
    data.lightPlansSold +
    data.plusPlansSold +
    data.megaPlusPlansSold +
    data.lightMonthlyPlansSold +
    data.plusMonthlyPlansSold;
  const newMemberships = plansSold;

  const date = parseDateKey(data.date);
  const salesSettings = await getOrCreateSalesSettings();
  const firstMonthOfferUnitPrice = salesSettings.promotionalFirstMonthPrice;
  const report = await db.dailyReport.upsert({
    where: {
      userId_date: {
        userId: targetUserId,
        date,
      },
    },
    update: {
      visitsPresential: data.visitsPresential,
      whatsappSalesChats: data.whatsappSalesChats,
      lightPlansSold: data.lightPlansSold,
      plusPlansSold: data.plusPlansSold,
      megaPlusPlansSold: data.megaPlusPlansSold,
      lightMonthlyPlansSold: data.lightMonthlyPlansSold,
      plusMonthlyPlansSold: data.plusMonthlyPlansSold,
      plusDiscountApplied,
      megaDiscountApplied,
      firstMonthOfferUnitPrice,
      plansSold,
      dayuseSold: data.dayuseSold,
      newMemberships,
      cancellations: data.cancellations,
      gympassSignups: data.gympassSignups,
      notes: data.notes || null,
    },
    create: {
      userId: targetUserId,
      date,
      visitsPresential: data.visitsPresential,
      whatsappSalesChats: data.whatsappSalesChats,
      lightPlansSold: data.lightPlansSold,
      plusPlansSold: data.plusPlansSold,
      megaPlusPlansSold: data.megaPlusPlansSold,
      lightMonthlyPlansSold: data.lightMonthlyPlansSold,
      plusMonthlyPlansSold: data.plusMonthlyPlansSold,
      plusDiscountApplied,
      megaDiscountApplied,
      firstMonthOfferUnitPrice,
      plansSold,
      dayuseSold: data.dayuseSold,
      recoveryActionsCount: 0,
      recoveryActionUnitValue: 0,
      newMemberships,
      cancellations: data.cancellations,
      gympassSignups: data.gympassSignups,
      notes: data.notes || null,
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
  });

  return NextResponse.json({ report });
}
