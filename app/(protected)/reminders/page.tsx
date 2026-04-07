import { PageTitle } from "@/components/layout/page-title";
import { RemindersBoard } from "@/components/reminders/reminders-board";
import { requirePageSession } from "@/lib/auth/session";
import { getTodayKeyInSaoPaulo } from "@/lib/date-utils";

export default async function RemindersPage() {
  await requirePageSession();
  const todayKey = getTodayKeyInSaoPaulo();

  return (
    <div className="space-y-6">
      <PageTitle
        title="Lembretes e Anotacoes"
        description="Organize o fluxo de trabalho com checklist, horarios e alarmes."
      />
      <RemindersBoard initialDateKey={todayKey} />
    </div>
  );
}
