import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { badRequest, forbidden, unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { RECOVERY_SETTINGS_SINGLETON_ID } from "@/lib/recovery-settings";
import { recoverySettingsSchema } from "@/lib/schemas/recovery-settings";

async function getOrCreateRecoverySettings() {
  return db.recoverySettings.upsert({
    where: { id: RECOVERY_SETTINGS_SINGLETON_ID },
    update: {},
    create: { id: RECOVERY_SETTINGS_SINGLETON_ID },
  });
}

export async function GET() {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const settings = await getOrCreateRecoverySettings();
  return NextResponse.json({ settings });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();
  if (session.role !== UserRole.ADMIN) return forbidden();

  const body = await request.json().catch(() => null);
  const parsed = recoverySettingsSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message ?? "Dados invalidos.");
  }

  const settings = await db.$transaction(async (tx) => {
    const updatedSettings = await tx.recoverySettings.upsert({
      where: { id: RECOVERY_SETTINGS_SINGLETON_ID },
      update: {
        debtorStudentsCount: parsed.data.debtorStudentsCount,
        recoveryActionValue: parsed.data.recoveryActionValue,
      },
      create: {
        id: RECOVERY_SETTINGS_SINGLETON_ID,
        debtorStudentsCount: parsed.data.debtorStudentsCount,
        recoveryActionValue: parsed.data.recoveryActionValue,
      },
    });

    // Backfill: registros antigos com recuperacao > 0 e valor unitario 0
    // passam a usar o valor configurado no admin.
    if (updatedSettings.recoveryActionValue > 0) {
      await tx.dailyReport.updateMany({
        where: {
          recoveryActionsCount: { gt: 0 },
          recoveryActionUnitValue: 0,
        },
        data: {
          recoveryActionUnitValue: updatedSettings.recoveryActionValue,
        },
      });

      await tx.recoveryCampaignEntry.updateMany({
        where: {
          dailyRecoveredCount: { gt: 0 },
          recoveryActionUnitValue: 0,
        },
        data: {
          recoveryActionUnitValue: updatedSettings.recoveryActionValue,
        },
      });
    }

    return updatedSettings;
  });

  return NextResponse.json({ settings });
}
