import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { badRequest, forbidden, unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { formatDateKey, getTodayKeyInSaoPaulo, parseDateKey } from "@/lib/date-utils";
import { db } from "@/lib/db";
import {
  adjustDebtorStudentsCount,
  RECOVERY_SETTINGS_SINGLETON_ID,
} from "@/lib/recovery-settings";
import { recoveryActionEntrySchema } from "@/lib/schemas/recovery-action-entry";

type RecoveryActionErrorCode =
  | "DAILY_REPORT_NOT_FOUND"
  | "ENTRY_NOT_LATEST"
  | "TOTAL_LT_PREV";

class RecoveryActionError extends Error {
  constructor(public readonly code: RecoveryActionErrorCode) {
    super(code);
  }
}

function resolveTargetUserId(
  role: UserRole,
  sessionUserId: string,
  requestedUserId: string | null,
) {
  if (role === UserRole.ADMIN) {
    return requestedUserId ?? sessionUserId;
  }
  return sessionUserId;
}

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const { searchParams } = new URL(request.url);
  const dateKey = searchParams.get("date");
  if (!dateKey) {
    return badRequest("Informe date=YYYY-MM-DD.");
  }

  let date: Date;
  try {
    date = parseDateKey(dateKey);
  } catch {
    return badRequest("Data invalida. Use date=YYYY-MM-DD.");
  }

  const targetUserId = resolveTargetUserId(
    session.role,
    session.id,
    searchParams.get("userId"),
  );

  const [settings, entry, previousEntry, nextEntry, dailyReport] = await Promise.all([
    db.recoverySettings.upsert({
      where: { id: RECOVERY_SETTINGS_SINGLETON_ID },
      update: {},
      create: { id: RECOVERY_SETTINGS_SINGLETON_ID },
      select: {
        debtorStudentsCount: true,
        recoveryActionValue: true,
      },
    }),
    db.recoveryCampaignEntry.findUnique({
      where: {
        userId_date: {
          userId: targetUserId,
          date,
        },
      },
    }),
    db.recoveryCampaignEntry.findFirst({
      where: {
        userId: targetUserId,
        date: {
          lt: date,
        },
      },
      orderBy: { date: "desc" },
      select: {
        id: true,
        campaignTotalRecoveredCount: true,
      },
    }),
    db.recoveryCampaignEntry.findFirst({
      where: {
        userId: targetUserId,
        date: {
          gt: date,
        },
      },
      orderBy: { date: "asc" },
      select: { date: true },
    }),
    db.dailyReport.findUnique({
      where: {
        userId_date: {
          userId: targetUserId,
          date,
        },
      },
      select: { id: true },
    }),
  ]);

  const previousTotalRecoveredCount = previousEntry?.campaignTotalRecoveredCount ?? 0;
  const currentTotalRecoveredCount =
    entry?.campaignTotalRecoveredCount ?? previousTotalRecoveredCount;
  const dailyRecoveredCount = entry?.dailyRecoveredCount ?? 0;
  const recoveryActionUnitValue =
    entry?.recoveryActionUnitValue ?? settings.recoveryActionValue;

  return NextResponse.json({
    entry: entry
      ? {
          id: entry.id,
          date: formatDateKey(entry.date),
          campaignTotalRecoveredCount: entry.campaignTotalRecoveredCount,
          dailyRecoveredCount: entry.dailyRecoveredCount,
          recoveryActionUnitValue: entry.recoveryActionUnitValue,
          recoveredAmount: Number(
            (entry.dailyRecoveredCount * entry.recoveryActionUnitValue).toFixed(2),
          ),
          notes: entry.notes ?? "",
          updatedAt: entry.updatedAt.toISOString(),
        }
      : null,
    previousTotalRecoveredCount,
    currentTotalRecoveredCount,
    dailyRecoveredCount,
    recoveryActionUnitValue,
    hasDailyReport: Boolean(dailyReport),
    nextEntryDate: nextEntry ? formatDateKey(nextEntry.date) : null,
    recoverySettings: settings,
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const body = await request.json().catch(() => null);
  const parsed = recoveryActionEntrySchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message ?? "Dados invalidos.");
  }

  const data = parsed.data;
  const targetUserId = resolveTargetUserId(
    session.role,
    session.id,
    data.userId ?? null,
  );

  if (session.role !== UserRole.ADMIN && data.date !== getTodayKeyInSaoPaulo()) {
    return forbidden(
      "Colaborador pode criar/editar acao de recuperacao apenas no dia atual.",
    );
  }

  const date = parseDateKey(data.date);

  try {
    const result = await db.$transaction(async (tx) => {
      const dailyReport = await tx.dailyReport.findUnique({
        where: {
          userId_date: {
            userId: targetUserId,
            date,
          },
        },
        select: { id: true },
      });

      if (!dailyReport) {
        throw new RecoveryActionError("DAILY_REPORT_NOT_FOUND");
      }

      const [existingEntry, previousEntry, nextEntry, recoverySettings] =
        await Promise.all([
          tx.recoveryCampaignEntry.findUnique({
            where: {
              userId_date: {
                userId: targetUserId,
                date,
              },
            },
          }),
          tx.recoveryCampaignEntry.findFirst({
            where: {
              userId: targetUserId,
              date: { lt: date },
            },
            orderBy: { date: "desc" },
            select: { campaignTotalRecoveredCount: true },
          }),
          tx.recoveryCampaignEntry.findFirst({
            where: {
              userId: targetUserId,
              date: { gt: date },
            },
            orderBy: { date: "asc" },
            select: { id: true },
          }),
          tx.recoverySettings.upsert({
            where: { id: RECOVERY_SETTINGS_SINGLETON_ID },
            update: {},
            create: { id: RECOVERY_SETTINGS_SINGLETON_ID },
          }),
        ]);

      if (nextEntry) {
        throw new RecoveryActionError("ENTRY_NOT_LATEST");
      }

      const previousTotalRecoveredCount =
        previousEntry?.campaignTotalRecoveredCount ?? 0;

      if (data.campaignTotalRecoveredCount < previousTotalRecoveredCount) {
        throw new RecoveryActionError("TOTAL_LT_PREV");
      }

      const newDailyRecoveredCount =
        data.campaignTotalRecoveredCount - previousTotalRecoveredCount;
      const previousDailyRecoveredCount = existingEntry?.dailyRecoveredCount ?? 0;
      const deltaRecovered =
        newDailyRecoveredCount - previousDailyRecoveredCount;

      let updatedDebtorStudentsCount = recoverySettings.debtorStudentsCount;
      if (deltaRecovered !== 0) {
        updatedDebtorStudentsCount = adjustDebtorStudentsCount(
          recoverySettings.debtorStudentsCount,
          deltaRecovered,
        );
        await tx.recoverySettings.update({
          where: { id: recoverySettings.id },
          data: { debtorStudentsCount: updatedDebtorStudentsCount },
        });
      }

      const entry = await tx.recoveryCampaignEntry.upsert({
        where: {
          userId_date: {
            userId: targetUserId,
            date,
          },
        },
        update: {
          campaignTotalRecoveredCount: data.campaignTotalRecoveredCount,
          dailyRecoveredCount: newDailyRecoveredCount,
          recoveryActionUnitValue: recoverySettings.recoveryActionValue,
          notes: data.notes || null,
        },
        create: {
          userId: targetUserId,
          date,
          campaignTotalRecoveredCount: data.campaignTotalRecoveredCount,
          dailyRecoveredCount: newDailyRecoveredCount,
          recoveryActionUnitValue: recoverySettings.recoveryActionValue,
          notes: data.notes || null,
        },
      });

      await tx.dailyReport.update({
        where: { id: dailyReport.id },
        data: {
          recoveryActionsCount: newDailyRecoveredCount,
          recoveryActionUnitValue: recoverySettings.recoveryActionValue,
        },
      });

      return {
        entry,
        previousTotalRecoveredCount,
        recoverySettings: {
          debtorStudentsCount: updatedDebtorStudentsCount,
          recoveryActionValue: recoverySettings.recoveryActionValue,
        },
      };
    });

    return NextResponse.json({
      entry: {
        id: result.entry.id,
        date: formatDateKey(result.entry.date),
        campaignTotalRecoveredCount: result.entry.campaignTotalRecoveredCount,
        dailyRecoveredCount: result.entry.dailyRecoveredCount,
        recoveryActionUnitValue: result.entry.recoveryActionUnitValue,
        recoveredAmount: Number(
          (result.entry.dailyRecoveredCount * result.entry.recoveryActionUnitValue).toFixed(2),
        ),
        notes: result.entry.notes ?? "",
        updatedAt: result.entry.updatedAt.toISOString(),
      },
      previousTotalRecoveredCount: result.previousTotalRecoveredCount,
      recoverySettings: result.recoverySettings,
    });
  } catch (error) {
    if (error instanceof RecoveryActionError) {
      switch (error.code) {
        case "DAILY_REPORT_NOT_FOUND":
          return badRequest(
            "Crie primeiro o Registro Diario desta data para registrar a recuperacao.",
          );
        case "ENTRY_NOT_LATEST":
          return badRequest(
            "So e permitido editar a data mais recente de recuperacao do colaborador.",
          );
        case "TOTAL_LT_PREV":
          return badRequest(
            "O total acumulado nao pode ser menor que o total anterior da campanha.",
          );
        default:
          return badRequest("Dados invalidos.");
      }
    }
    throw error;
  }
}
