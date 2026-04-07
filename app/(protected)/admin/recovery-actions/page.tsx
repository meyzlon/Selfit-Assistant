import { RecoveryActionsManager } from "@/components/admin/recovery-actions-manager";
import { PageTitle } from "@/components/layout/page-title";
import { db } from "@/lib/db";
import { RECOVERY_SETTINGS_SINGLETON_ID } from "@/lib/recovery-settings";

export default async function AdminRecoveryActionsPage() {
  const settings = await db.recoverySettings.upsert({
    where: { id: RECOVERY_SETTINGS_SINGLETON_ID },
    update: {},
    create: { id: RECOVERY_SETTINGS_SINGLETON_ID },
  });

  return (
    <div className="space-y-6">
      <PageTitle
        title="Admin - Ações de recuperação"
        description="Configure o saldo devedor atual e o valor de cada recuperação."
      />
      <RecoveryActionsManager
        initialSettings={{
          debtorStudentsCount: settings.debtorStudentsCount,
          recoveryActionValue: settings.recoveryActionValue,
          updatedAt: settings.updatedAt.toISOString(),
        }}
      />
    </div>
  );
}
