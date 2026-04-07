import { UserRole } from "@prisma/client";

import { PageTitle } from "@/components/layout/page-title";
import { RecoveryActionsForm } from "@/components/recovery/recovery-actions-form";
import { requirePageSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { RECOVERY_SETTINGS_SINGLETON_ID } from "@/lib/recovery-settings";

export default async function RecoveryActionsPage() {
  const session = await requirePageSession();
  const users =
    session.role === UserRole.ADMIN
      ? await db.user.findMany({
          orderBy: { name: "asc" },
          select: { id: true, name: true, email: true },
        })
      : [{ id: session.id, name: session.name, email: session.email }];

  const recoverySettings = await db.recoverySettings.upsert({
    where: { id: RECOVERY_SETTINGS_SINGLETON_ID },
    update: {},
    create: { id: RECOVERY_SETTINGS_SINGLETON_ID },
    select: { debtorStudentsCount: true, recoveryActionValue: true },
  });

  return (
    <div className="space-y-6">
      <PageTitle
        title="Ações de Recuperação"
        description="Lance o total acumulado da campanha. O sistema calcula automaticamente o delta do dia para refletir no caixa."
      />
      <RecoveryActionsForm
        session={session}
        collaborators={users}
        initialRecoverySettings={recoverySettings}
      />
    </div>
  );
}
