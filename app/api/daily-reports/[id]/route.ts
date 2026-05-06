import { Prisma, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { badRequest, forbidden, notFound, unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { formatDateKey, parseDateKey } from "@/lib/date-utils";
import { db } from "@/lib/db";
import {
  adjustDebtorStudentsCount,
  RECOVERY_SETTINGS_SINGLETON_ID,
} from "@/lib/recovery-settings";
import { getOrCreateSalesSettings } from "@/lib/sales-settings";
import { dailyReportSchema } from "@/lib/schemas/daily-report";

type Params = {
  params: Promise<{ id: string }>;
};

async function requireAdminSession() {
  const session = await getSessionUser();
  if (!session) {
    return { session: null, error: unauthorized() };
  }
  if (session.role !== UserRole.ADMIN) {
    return { session, error: forbidden() };
  }
  return { session, error: null };
}

export async function PATCH(request: Request, { params }: Params) {
  const guard = await requireAdminSession();
  if (guard.error) return guard.error;

  const { id } = await params;
  const existing = await db.dailyReport.findUnique({
    where: { id },
    select: {
      id: true,
      userId: true,
      date: true,
      recoveryActionsCount: true,
    },
  });
  if (!existing) {
    return notFound("Registro nao encontrado.");
  }

  const body = await request.json().catch(() => null);
  const parsed = dailyReportSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message ?? "Dados invalidos.");
  }

  const data = parsed.data;
  const linkedRecoveryEntry = await db.recoveryCampaignEntry.findUnique({
    where: {
      userId_date: {
        userId: existing.userId,
        date: existing.date,
      },
    },
    select: { id: true },
  });

  if (
    linkedRecoveryEntry &&
    data.date !== formatDateKey(existing.date)
  ) {
    return badRequest(
      "Este registro possui recuperacao vinculada. Ajuste a recuperacao na aba dedicada antes de alterar a data.",
    );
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
  const salesSettings = await getOrCreateSalesSettings();

  try {
    const updated = await db.dailyReport.update({
      where: { id },
      data: {
        date: parseDateKey(data.date),
        visitsPresential: data.visitsPresential,
        whatsappSalesChats: data.whatsappSalesChats,
        lightPlansSold: data.lightPlansSold,
        plusPlansSold: data.plusPlansSold,
        megaPlusPlansSold: data.megaPlusPlansSold,
        lightMonthlyPlansSold: data.lightMonthlyPlansSold,
        plusMonthlyPlansSold: data.plusMonthlyPlansSold,
        plusDiscountApplied,
        megaDiscountApplied,
        firstMonthOfferUnitPrice: salesSettings.promotionalFirstMonthPrice,
        plansSold,
        dayuseSold: data.dayuseSold,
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

    return NextResponse.json({ report: updated });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return badRequest(
        "Ja existe um registro para este colaborador na data informada.",
      );
    }

    throw error;
  }
}

export async function DELETE(_: Request, { params }: Params) {
  const guard = await requireAdminSession();
  if (guard.error) return guard.error;

  const { id } = await params;
  const existing = await db.dailyReport.findUnique({
    where: { id },
    select: { id: true, userId: true, date: true, recoveryActionsCount: true },
  });
  if (!existing) {
    return notFound("Registro nao encontrado.");
  }

  const nextRecoveryEntry = await db.recoveryCampaignEntry.findFirst({
    where: {
      userId: existing.userId,
      date: { gt: existing.date },
    },
    orderBy: { date: "asc" },
    select: { id: true },
  });

  const linkedEntry = await db.recoveryCampaignEntry.findUnique({
    where: {
      userId_date: {
        userId: existing.userId,
        date: existing.date,
      },
    },
    select: { id: true },
  });

  if (linkedEntry && nextRecoveryEntry) {
    return badRequest(
      "Nao e possivel excluir este registro: existe recuperacao lancada em data posterior.",
    );
  }

  await db.$transaction(async (tx) => {
    const currentLinkedEntry = await tx.recoveryCampaignEntry.findUnique({
      where: {
        userId_date: {
          userId: existing.userId,
          date: existing.date,
        },
      },
      select: { id: true, dailyRecoveredCount: true },
    });

    await tx.dailyReport.delete({ where: { id } });

    const recoveredCountToRollback =
      currentLinkedEntry?.dailyRecoveredCount ?? existing.recoveryActionsCount;
    if (recoveredCountToRollback > 0) {
      const recoverySettings = await tx.recoverySettings.upsert({
        where: { id: RECOVERY_SETTINGS_SINGLETON_ID },
        update: {},
        create: { id: RECOVERY_SETTINGS_SINGLETON_ID },
      });

      await tx.recoverySettings.update({
        where: { id: recoverySettings.id },
        data: {
          debtorStudentsCount: adjustDebtorStudentsCount(
            recoverySettings.debtorStudentsCount,
            -recoveredCountToRollback,
          ),
        },
      });
    }

    if (currentLinkedEntry) {
      await tx.recoveryCampaignEntry.delete({
        where: { id: currentLinkedEntry.id },
      });
    }
  });

  return NextResponse.json({ success: true });
}
