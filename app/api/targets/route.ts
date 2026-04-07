import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { badRequest, forbidden, unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { monthlyTargetSchema } from "@/lib/schemas/monthly-target";

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month");

  if (month) {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return badRequest("Mes invalido. Use month=YYYY-MM.");
    }
    const target = await db.monthlyTarget.findUnique({
      where: { month },
    });
    return NextResponse.json({ target });
  }

  const targets = await db.monthlyTarget.findMany({
    orderBy: { month: "desc" },
    take: 12,
  });
  return NextResponse.json({ targets });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();
  if (session.role !== UserRole.ADMIN) return forbidden();

  const body = await request.json().catch(() => null);
  const parsed = monthlyTargetSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message ?? "Dados invalidos.");
  }

  const data = parsed.data;
  const target = await db.monthlyTarget.upsert({
    where: { month: data.month },
    update: {
      targetPlansSold: data.targetPlansSold,
      targetWhatsappSalesChats: data.targetWhatsappSalesChats ?? null,
      targetNewMemberships: data.targetNewMemberships ?? null,
      targetConversionRate: data.targetConversionRate ?? null,
      averagePlanTicket: data.averagePlanTicket ?? null,
    },
    create: {
      month: data.month,
      targetPlansSold: data.targetPlansSold,
      targetWhatsappSalesChats: data.targetWhatsappSalesChats ?? null,
      targetNewMemberships: data.targetNewMemberships ?? null,
      targetConversionRate: data.targetConversionRate ?? null,
      averagePlanTicket: data.averagePlanTicket ?? null,
    },
  });

  return NextResponse.json({ target });
}
