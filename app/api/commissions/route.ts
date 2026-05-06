import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { badRequest, forbidden, unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { formatMonthKey, getTodayKeyInSaoPaulo, parseDateKey } from "@/lib/date-utils";
import { db } from "@/lib/db";
import {
  CommissionMonthlyReportPayload,
  commissionMonthlyReportSchema,
} from "@/lib/schemas/commission-monthly-report";

function parseMonthOrDefault(rawMonth: string | null) {
  if (rawMonth == null || rawMonth.trim() === "") {
    return formatMonthKey(parseDateKey(getTodayKeyInSaoPaulo()));
  }

  const month = rawMonth.trim();
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new Error("Mes invalido. Use month=YYYY-MM.");
  }
  return month;
}

function toDefaultReport(month: string): CommissionMonthlyReportPayload {
  return {
    month,
    revenueReceived: 0,
    recoveredAmount: 0,
    delinquencyPercent: 8,
    npsScore: 70,
    npsResponseRate: 20,
  };
}

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const { searchParams } = new URL(request.url);
  let month: string;
  try {
    month = parseMonthOrDefault(searchParams.get("month"));
  } catch (error) {
    return badRequest(error instanceof Error ? error.message : "Mes invalido.");
  }

  const report = await db.commissionMonthlyReport.findUnique({
    where: { month },
    select: {
      id: true,
      month: true,
      revenueReceived: true,
      recoveredAmount: true,
      delinquencyPercent: true,
      npsScore: true,
      npsResponseRate: true,
      updatedByUserId: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({
    report: report ?? toDefaultReport(month),
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();
  if (session.role !== UserRole.ADMIN) {
    return forbidden("Somente admin pode salvar o fechamento mensal.");
  }

  const body = await request.json().catch(() => null);
  const parsed = commissionMonthlyReportSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message ?? "Dados invalidos.");
  }

  const data = parsed.data;
  const report = await db.commissionMonthlyReport.upsert({
    where: { month: data.month },
    update: {
      revenueReceived: data.revenueReceived,
      recoveredAmount: data.recoveredAmount,
      delinquencyPercent: data.delinquencyPercent,
      npsScore: data.npsScore,
      npsResponseRate: data.npsResponseRate,
      updatedByUserId: session.id,
    },
    create: {
      month: data.month,
      revenueReceived: data.revenueReceived,
      recoveredAmount: data.recoveredAmount,
      delinquencyPercent: data.delinquencyPercent,
      npsScore: data.npsScore,
      npsResponseRate: data.npsResponseRate,
      updatedByUserId: session.id,
    },
    select: {
      id: true,
      month: true,
      revenueReceived: true,
      recoveredAmount: true,
      delinquencyPercent: true,
      npsScore: true,
      npsResponseRate: true,
      updatedByUserId: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ report });
}
