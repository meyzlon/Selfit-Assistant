import { TargetsManager } from "@/components/admin/targets-manager";
import { PageTitle } from "@/components/layout/page-title";
import { formatMonthKey, getTodayKeyInSaoPaulo, parseDateKey } from "@/lib/date-utils";
import { db } from "@/lib/db";

export default async function AdminTargetsPage() {
  const targets = await db.monthlyTarget.findMany({
    orderBy: { month: "desc" },
    take: 12,
  });

  const defaultMonth = formatMonthKey(parseDateKey(getTodayKeyInSaoPaulo()));

  return (
    <div className="space-y-6">
      <PageTitle
        title="Admin - Metas"
        description="Defina metas mensais para acompanhar progresso e projecoes."
      />
      <TargetsManager
        initialTargets={targets.map((target) => ({
          ...target,
          createdAt: target.createdAt.toISOString(),
          updatedAt: target.updatedAt.toISOString(),
        }))}
        defaultMonth={defaultMonth}
      />
    </div>
  );
}
