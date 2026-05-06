import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { badRequest, forbidden, unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getOrCreateSalesSettings } from "@/lib/sales-settings";
import { salesSettingsSchema } from "@/lib/schemas/sales-settings";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const settings = await getOrCreateSalesSettings();
  return NextResponse.json({ settings });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();
  if (session.role !== UserRole.ADMIN) return forbidden();

  const body = await request.json().catch(() => null);
  const parsed = salesSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message ?? "Dados invalidos.");
  }

  const settings = await getOrCreateSalesSettings();
  const updated = await db.salesSettings.update({
    where: { id: settings.id },
    data: {
      promotionalFirstMonthPrice: parsed.data.promotionalFirstMonthPrice,
    },
  });

  return NextResponse.json({ settings: updated });
}
