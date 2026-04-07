import { NextResponse } from "next/server";

import { badRequest, unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { formatDateKey, parseDateKey } from "@/lib/date-utils";
import { db } from "@/lib/db";
import { createReminderSchema } from "@/lib/schemas/reminder";

function toReminderResponse(
  reminder: {
    id: string;
    title: string;
    notes: string | null;
    taskDate: Date | null;
    startTime: string | null;
    endTime: string | null;
    remindAt: Date | null;
    isDone: boolean;
    createdAt: Date;
    updatedAt: Date;
  },
) {
  return {
    id: reminder.id,
    title: reminder.title,
    notes: reminder.notes ?? "",
    taskDate: reminder.taskDate ? formatDateKey(reminder.taskDate) : "",
    startTime: reminder.startTime ?? "",
    endTime: reminder.endTime ?? "",
    remindAt: reminder.remindAt ? reminder.remindAt.toISOString() : "",
    isDone: reminder.isDone,
    createdAt: reminder.createdAt.toISOString(),
    updatedAt: reminder.updatedAt.toISOString(),
  };
}

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const { searchParams } = new URL(request.url);
  const dateKey = searchParams.get("date");

  if (dateKey && !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return badRequest("Data invalida. Use YYYY-MM-DD.");
  }

  const reminders = await db.reminderItem.findMany({
    where: {
      userId: session.id,
      ...(dateKey ? { taskDate: parseDateKey(dateKey) } : {}),
    },
    orderBy: [{ taskDate: "asc" }, { startTime: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({
    reminders: reminders.map(toReminderResponse),
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const body = await request.json().catch(() => null);
  const parsed = createReminderSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message ?? "Dados invalidos.");
  }

  const data = parsed.data;
  if (
    data.startTime &&
    data.endTime &&
    data.startTime !== "" &&
    data.endTime !== "" &&
    data.endTime < data.startTime
  ) {
    return badRequest("Horario final deve ser maior ou igual ao inicial.");
  }

  const remindAtDate = data.remindAt ? new Date(data.remindAt) : null;
  if (remindAtDate && Number.isNaN(remindAtDate.getTime())) {
    return badRequest("Lembrete invalido.");
  }

  const created = await db.reminderItem.create({
    data: {
      userId: session.id,
      title: data.title,
      notes: data.notes || null,
      taskDate: data.taskDate ? parseDateKey(data.taskDate) : null,
      startTime: data.startTime || null,
      endTime: data.endTime || null,
      remindAt: remindAtDate,
    },
  });

  return NextResponse.json({ reminder: toReminderResponse(created) });
}
