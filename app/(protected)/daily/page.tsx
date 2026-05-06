import { UserRole } from "@prisma/client";

import { DailyReportForm } from "@/components/daily/daily-report-form";
import { PageTitle } from "@/components/layout/page-title";
import { requirePageSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getOrCreateSalesSettings } from "@/lib/sales-settings";

export default async function DailyPage() {
  const session = await requirePageSession();
  const salesSettings = await getOrCreateSalesSettings();
  const users =
    session.role === UserRole.ADMIN
      ? await db.user.findMany({
          orderBy: { name: "asc" },
          select: { id: true, name: true, email: true },
        })
      : [{ id: session.id, name: session.name, email: session.email }];
  return (
    <div className="space-y-6">
      <PageTitle
        title="Registro Diário"
        description="Ao selecionar data (e colaborador, para admin), o sistema carrega automaticamente um registro existente para edição."
      />
      <DailyReportForm
        session={session}
        collaborators={users}
        firstMonthOfferPrice={salesSettings.promotionalFirstMonthPrice}
      />
    </div>
  );
}
