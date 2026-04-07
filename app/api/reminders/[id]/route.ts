import { NextResponse } from "next/server";

import { badRequest, notFound, unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { formatDateKey, parseDateKey } from "@/lib/date-utils";
import { db } from "@/lib/db";
import { updateReminderSchema } from "@/lib/schemas/reminder";

type Params = {
  params: Promise<{ id: string }>;
};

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

export async function PATCH(request: Request, { params }: Params) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const { id } = await params;
  const existing = await db.reminderItem.findFirst({
    where: {
      id,
      userId: session.id,
    },
  });
  if (!existing) return notFound("Lembrete nao encontrado.");

  const body = await request.json().catch(() => null);
  const parsed = updateReminderSchema.safeParse(body);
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

  const updateData: {
    title?: string;
    notes?: string | null;
    taskDate?: Date | null;
    startTime?: string | null;
    endTime?: string | null;
    remindAt?: Date | null;
    isDone?: boolean;
  } = {};

  if (data.title !== undefined) updateData.title = data.title;
  if (data.notes !== undefined) updateData.notes = data.notes || null;
  if (data.taskDate !== undefined) {
    updateData.taskDate = data.taskDate ? parseDateKey(data.taskDate) : null;
  }
  if (data.startTime !== undefined) updateData.startTime = data.startTime || null;
  if (data.endTime !== undefined) updateData.endTime = data.endTime || null;
  if (data.remindAt !== undefined) {
    if (!data.remindAt) {
      updateData.remindAt = null;
    } else {
      const remindAtDate = new Date(data.remindAt);
      if (Number.isNaN(remindAtDate.getTime())) {
        return badRequest("Lembrete invalido.");
      }
      updateData.remindAt = remindAtDate;
    }
  }
  if (data.isDone !== undefined) updateData.isDone = data.isDone;

  if (!Object.keys(updateData).length) {
    return badRequest("Nenhum campo para atualizar.");
  }

  const updated = await db.reminderItem.update({
    where: { id },
    data: updateData,
  });

  return NextResponse.json({ reminder: toReminderResponse(updated) });
}

export async function DELETE(_: Request, { params }: Params) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const { id } = await params;
  const existing = await db.reminderItem.findFirst({
    where: {
      id,
      userId: session.id,
    },
    select: { id: true },
  });

  if (!existing) return notFound("Lembrete nao encontrado.");

  await db.reminderItem.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
