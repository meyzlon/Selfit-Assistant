import { NextResponse } from "next/server";

import { badRequest, unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import {
  formatMonthKey,
  getTodayKeyInSaoPaulo,
  parseDateKey,
} from "@/lib/date-utils";
import {
  getDailyDashboard,
  getMonthlyDashboard,
  getWeeklyDashboard,
} from "@/lib/dashboard-service";

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const { searchParams } = new URL(request.url);
  const period = searchParams.get("period") ?? "day";

  if (period === "day") {
    const dateKey = searchParams.get("date") ?? getTodayKeyInSaoPaulo();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return badRequest("Data invalida. Use date=YYYY-MM-DD.");
    }
    const data = await getDailyDashboard(session, dateKey);
    return NextResponse.json(data);
  }

  if (period === "week") {
    const dateKey = searchParams.get("date") ?? getTodayKeyInSaoPaulo();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return badRequest("Data invalida. Use date=YYYY-MM-DD.");
    }
    const data = await getWeeklyDashboard(session, dateKey);
    return NextResponse.json(data);
  }

  if (period === "month") {
    const monthKey =
      searchParams.get("month") ??
      formatMonthKey(parseDateKey(getTodayKeyInSaoPaulo()));
    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      return badRequest("Mes invalido. Use month=YYYY-MM.");
    }
    const data = await getMonthlyDashboard(session, monthKey);
    return NextResponse.json(data);
  }

  return badRequest("Periodo invalido. Use period=day|week|month.");
}
