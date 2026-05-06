import { CommissionSimulator } from "@/components/commissions/commission-simulator";
import { PageTitle } from "@/components/layout/page-title";
import { requirePageSession } from "@/lib/auth/session";
import { formatMonthKey, getTodayKeyInSaoPaulo, parseDateKey } from "@/lib/date-utils";
import { db } from "@/lib/db";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function getQueryMonth(
  query: Record<string, string | string[] | undefined>,
  fallbackMonth: string,
) {
  const rawValue = query.month;
  const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;
  if (typeof value !== "string") return fallbackMonth;
  return /^\d{4}-\d{2}$/.test(value) ? value : fallbackMonth;
}

export default async function CommissionsPage({ searchParams }: PageProps) {
  const session = await requirePageSession();
  const query = await searchParams;

  const defaultMonth = formatMonthKey(parseDateKey(getTodayKeyInSaoPaulo()));
  const month = getQueryMonth(query, defaultMonth);

  const report = await db.commissionMonthlyReport.findUnique({
    where: { month },
    select: {
      id: true,
      month: true,
      revenueReceived: true,
      recoveredAmount: true,
      delinquencyPercent: true,
      npsScore: true,
      npsResponseRate: true,
      updatedAt: true,
    },
  });

  const initialReport = report ?? {
    month,
    revenueReceived: 0,
    recoveredAmount: 0,
    delinquencyPercent: 8,
    npsScore: 70,
    npsResponseRate: 20,
  };
  const normalizedInitialReport = report
    ? {
        ...initialReport,
        updatedAt: report.updatedAt.toISOString(),
      }
    : initialReport;

  return (
    <div className="space-y-6">
      <PageTitle
        title="Comissoes"
        description="MVP local para fechamento mensal: ajuste os valores e veja a projecao da comissao em tempo real."
      />
      <CommissionSimulator
        initialMonth={month}
        initialReport={normalizedInitialReport}
        canEdit={session.role === "ADMIN"}
      />
    </div>
  );
}
