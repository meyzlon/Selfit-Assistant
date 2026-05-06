import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MetricCard } from "@/components/dashboard/metric-card";
import { PageTitle } from "@/components/layout/page-title";
import { DetailedRecordsTable } from "@/components/reports/detailed-records-table";
import { ReportsFilters } from "@/components/reports/reports-filters";
import { requirePageSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { parseReportPeriod } from "@/lib/report-period";
import { formatCurrency, formatDate, formatInteger } from "@/lib/format";
import { calculateGympassEquivalentRevenue } from "@/lib/metrics";
import { getDetailedReportByRange } from "@/lib/reports-service";
import { getOrCreateSalesSettings } from "@/lib/sales-settings";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ReportsPage({ searchParams }: PageProps) {
  const session = await requirePageSession();
  const query = await searchParams;
  const period = parseReportPeriod(query);

  const report = await getDetailedReportByRange(session, {
    startDateKey: period.startDateKey,
    endDateKey: period.endDateKey,
  });
  const salesSettings = await getOrCreateSalesSettings();
  const monthKeys = [...new Set(report.rows.map((row) => row.date.slice(0, 7)))];
  const monthlyTargets = monthKeys.length
    ? await db.monthlyTarget.findMany({
        where: { month: { in: monthKeys } },
        select: { month: true, targetPlansSold: true },
      })
    : [];
  const monthlyTargetsByMonth = Object.fromEntries(
    monthlyTargets.map((target) => [target.month, target.targetPlansSold]),
  ) as Record<string, number>;

  const periodLabel =
    period.period === "all"
      ? "Todo o período"
      : period.period === "day"
        ? `Dia ${formatDate(period.dayKey)}`
        : period.period === "week"
          ? `Semana ${period.weekKey}`
          : period.period === "month"
            ? `Mês ${period.monthKey}`
            : `${formatDate(period.rangeStartKey)} até ${formatDate(period.rangeEndKey)}`;
  const baseRevenue = Math.max(
    0,
    report.totals.totalRevenue - report.totals.recoveryActionsRevenue,
  );

  return (
    <div className="space-y-6">
      <PageTitle
        title="Relatórios"
        description={`Consolidado detalhado para ${periodLabel}.`}
      />

      <ReportsFilters
        period={period.period}
        dayKey={period.dayKey}
        weekKey={period.weekKey}
        monthKey={period.monthKey}
        rangeStartKey={period.rangeStartKey}
        rangeEndKey={period.rangeEndKey}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          title="Planos vendidos"
          value={formatInteger(report.totals.plansSold)}
        />
        <MetricCard
          title="Faturamento"
          value={formatCurrency(report.totals.totalRevenue)}
          subtitle="Inclui receita base + recuperação"
        />
        <MetricCard
          title="Receita base"
          value={formatCurrency(baseRevenue)}
        />
        <MetricCard
          title="Cancelamentos"
          value={formatInteger(report.totals.cancellations)}
        />
        <MetricCard
          title="Inscrições Gympass"
          value={formatInteger(report.totals.gympassSignups)}
          subtitle={`A cada 5 Gympass ~= R$ 129,90 | Equivalente: ${formatCurrency(
            calculateGympassEquivalentRevenue(report.totals.gympassSignups),
          )}`}
        />
        <MetricCard
          title="Recuperação"
          value={formatCurrency(report.totals.recoveryActionsRevenue)}
          subtitle={`${formatInteger(report.totals.recoveryActionsCount)} ações`}
        />
      </div>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Ranking por planos vendidos</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Colaborador</TableHead>
                <TableHead>Planos vendidos</TableHead>
                <TableHead>Faturamento</TableHead>
                <TableHead>Cancelamentos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.ranking.length ? (
                report.ranking.map((row, index) => (
                  <TableRow key={row.userId}>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell>{row.name}</TableCell>
                    <TableCell>{formatInteger(row.plansSold)}</TableCell>
                    <TableCell>{formatCurrency(row.totalRevenue)}</TableCell>
                    <TableCell>{formatInteger(row.cancellations)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    Sem dados para o período selecionado.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Registros detalhados</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailedRecordsTable
            rows={report.rows}
            isAdmin={session.role === "ADMIN"}
            monthlyTargetsByMonth={monthlyTargetsByMonth}
            promotionalFirstMonthPrice={salesSettings.promotionalFirstMonthPrice}
          />
        </CardContent>
      </Card>
    </div>
  );
}
