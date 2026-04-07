import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { MetricCard } from "@/components/dashboard/metric-card";
import { PeriodSwitcher } from "@/components/dashboard/period-switcher";
import { ProgressBar } from "@/components/dashboard/progress-bar";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { PageTitle } from "@/components/layout/page-title";
import { requirePageSession } from "@/lib/auth/session";
import {
  formatMonthKey,
  getTodayKeyInSaoPaulo,
  parseDateKey,
} from "@/lib/date-utils";
import {
  getDailyDashboard,
  getMonthlyDashboard,
  getWeeklyDashboard,
} from "@/lib/dashboard-service";
import {
  formatCurrency,
  formatDate,
  formatInteger,
  formatPercent,
} from "@/lib/format";
import {
  GYMPASS_EQUIVALENT_SIGNUPS,
  calculateGympassEquivalentRevenue,
} from "@/lib/metrics";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function parsePeriod(value?: string) {
  if (value === "week") return "week";
  if (value === "month") return "month";
  return "day";
}

function projectionStatusBadge(status: string) {
  if (status === "ACIMA_DA_META") return <Badge>Acima da meta</Badge>;
  if (status === "NO_CAMINHO") return <Badge variant="secondary">No caminho</Badge>;
  if (status === "META_EM_RISCO") return <Badge variant="destructive">Meta em risco</Badge>;
  return <Badge variant="outline">Sem meta</Badge>;
}

export default async function DashboardPage({ searchParams }: PageProps) {
  const session = await requirePageSession();
  const query = await searchParams;

  const todayKey = getTodayKeyInSaoPaulo();
  const period = parsePeriod(typeof query.period === "string" ? query.period : undefined);
  const selectedDate =
    typeof query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(query.date)
      ? query.date
      : todayKey;
  const selectedMonth =
    typeof query.month === "string" && /^\d{4}-\d{2}$/.test(query.month)
      ? query.month
      : formatMonthKey(parseDateKey(todayKey));

  const actions = (
    <>
      <PeriodSwitcher period={period} />
      <DashboardFilters
        period={period}
        dateKey={selectedDate}
        monthKey={selectedMonth}
      />
    </>
  );

  if (period === "day") {
    const data = await getDailyDashboard(session, selectedDate);
    return (
      <div className="space-y-6">
        <PageTitle
          title="Dashboard Diário"
          description={`Totais do dia ${formatDate(data.dateKey)}.`}
          actions={actions}
        />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
          <MetricCard title="Planos vendidos" value={formatInteger(data.totals.plansSold)} />
          <MetricCard
            title="Atendimentos presenciais"
            value={formatInteger(data.totals.visitsPresential)}
          />
          <MetricCard
            title="Atendimento WhatsApp"
            value={formatInteger(data.totals.whatsappSalesChats)}
          />
          <MetricCard
            title="Faturamento do dia"
            value={formatCurrency(data.totals.totalRevenue)}
            subtitle="Inclui planos, day use e recuperações."
          />
          <MetricCard
            title="Recuperação do dia"
            value={formatCurrency(data.totals.recoveryActionsRevenue)}
            subtitle={`${formatInteger(data.totals.recoveryActionsCount)} ações de recuperação`}
          />
          <MetricCard
            title="Meta sugerida do dia"
            value={
              data.targetGuide
                ? formatInteger(data.targetGuide.suggestedDailyTarget)
                : "Sem meta"
            }
            subtitle={
              data.targetGuide
                ? `Faltam ${formatInteger(data.targetGuide.remainingToTarget)} planos para a meta mensal.`
                : "Defina a meta mensal em Admin > Metas."
            }
          />
        </div>

        <Card className="border-white/10 bg-card/80">
          <CardHeader>
            <CardTitle>Ranking do dia por planos vendidos</CardTitle>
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
                {data.ranking.length ? (
                  data.ranking.map((row) => (
                    <TableRow key={row.userId}>
                      <TableCell>{row.position}</TableCell>
                      <TableCell>{row.name}</TableCell>
                      <TableCell>{formatInteger(row.plansSold)}</TableCell>
                      <TableCell>{formatCurrency(row.totalRevenue)}</TableCell>
                      <TableCell>{formatInteger(row.cancellations)}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="text-muted-foreground">
                      Sem registros para esta data.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (period === "week") {
    const data = await getWeeklyDashboard(session, selectedDate);
    return (
      <div className="space-y-6">
          <PageTitle
            title="Dashboard Semanal"
            description={`Semana de ${formatDate(data.weekStart)} até ${formatDate(
              data.weekEnd,
            )}.`}
            actions={actions}
        />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
          <MetricCard title="Planos vendidos" value={formatInteger(data.totals.plansSold)} />
          <MetricCard
            title="Faturamento semanal"
            value={formatCurrency(data.totals.totalRevenue)}
            subtitle="Inclui planos, day use e recuperações."
          />
          <MetricCard title="Cancelamentos" value={formatInteger(data.totals.cancellations)} />
          <MetricCard
            title="Recuperação semanal"
            value={formatCurrency(data.totals.recoveryActionsRevenue)}
            subtitle={`${formatInteger(data.totals.recoveryActionsCount)} ações no período`}
          />
          <MetricCard
            title="Conversão semanal"
            value={formatPercent(data.conversionRate)}
            subtitle="Percentual de conversão de vendas no período."
          />
          <MetricCard
            title="Meta sugerida da semana"
            value={
              data.targetGuide
                ? formatInteger(data.targetGuide.suggestedWeekTarget)
                : "Sem meta"
            }
            subtitle={
              data.targetGuide
                 ? `Faltam ${formatInteger(data.targetGuide.missingForThisWeek)} nesta semana e ${formatInteger(data.targetGuide.remainingToTarget)} no mês.`
                 : "Defina a meta mensal em Admin > Metas."
            }
          />
        </div>

        <Card className="border-white/10 bg-card/80">
          <CardHeader>
            <CardTitle>Tendência diária (últimos 14 dias)</CardTitle>
          </CardHeader>
          <CardContent>
            <TrendChart
              data={data.trend.map((point) => ({
                ...point,
                date: formatDate(point.date).slice(0, 5),
              }))}
              xKey="date"
              lines={[
                { key: "plansSold", name: "Planos vendidos", color: "#fafafa" },
                { key: "totalRevenue", name: "Faturamento", color: "#9ca3af" },
                { key: "cancellations", name: "Cancelamentos", color: "#525252" },
              ]}
            />
          </CardContent>
        </Card>

        <Card className="border-white/10 bg-card/80">
          <CardHeader>
            <CardTitle>Ranking da semana por planos vendidos</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Colaborador</TableHead>
                  <TableHead>Planos vendidos</TableHead>
                  <TableHead>Faturamento</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.ranking.length ? (
                  data.ranking.map((row, index) => (
                    <TableRow key={row.userId}>
                      <TableCell>{index + 1}</TableCell>
                      <TableCell>{row.name}</TableCell>
                      <TableCell>{formatInteger(row.plansSold)}</TableCell>
                      <TableCell>{formatCurrency(row.totalRevenue)}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      Sem registros para esta semana.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    );
  }

  const data = await getMonthlyDashboard(session, selectedMonth);
  return (
    <div className="space-y-6">
      <PageTitle
        title="Dashboard Mensal"
        description={`Mês selecionado: ${data.monthKey}.`}
        actions={actions}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
        <MetricCard title="Planos vendidos" value={formatInteger(data.totals.plansSold)} />
        <MetricCard
          title="Faturamento"
          value={formatCurrency(data.totals.totalRevenue)}
          subtitle="Inclui planos, day use e recuperações."
        />
        <MetricCard title="Cancelamentos" value={formatInteger(data.totals.cancellations)} />
        <MetricCard
          title="Recuperação"
          value={formatCurrency(data.totals.recoveryActionsRevenue)}
          subtitle={`${formatInteger(data.totals.recoveryActionsCount)} ações no mês`}
        />
        <MetricCard
          title="Inscrições Gympass"
          value={formatInteger(data.totals.gympassSignups)}
          subtitle={`A cada ${GYMPASS_EQUIVALENT_SIGNUPS} Gympass ~= R$ 129,90 | Equivalente: ${formatCurrency(
            calculateGympassEquivalentRevenue(data.totals.gympassSignups),
          )}`}
        />
        <MetricCard
          title="Faltam para a meta"
          value={
            data.remainingToTarget != null
              ? formatInteger(data.remainingToTarget)
              : "Sem meta"
          }
          subtitle={
            data.requiredPerDayToHitTarget != null
               ? `Necessária média de ${data.requiredPerDayToHitTarget.toFixed(2)} planos/dia no restante.`
               : "Defina a meta mensal em Admin > Metas."
          }
        />
      </div>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Meta e projeção mensal</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Progresso da meta de planos vendidos
              </p>
              <p className="text-2xl font-semibold">
                {data.target?.targetPlansSold
                  ? `${formatInteger(data.totals.plansSold)} / ${formatInteger(
                      data.target.targetPlansSold,
                    )}`
                  : `${formatInteger(data.totals.plansSold)} (sem meta)`}
              </p>
              <ProgressBar value={data.progressPercent ?? 0} />
              <p className="text-xs text-muted-foreground">
                {data.progressPercent != null
                  ? `${data.progressPercent.toFixed(2)}% da meta`
                  : "Defina uma meta em Admin > Metas"}
              </p>
              {data.remainingToTarget != null ? (
                <p className="text-xs text-muted-foreground">
                  Faltam {formatInteger(data.remainingToTarget)} planos para a meta do mês.
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Projeção: média diária atual x dias do mês
              </p>
              <p className="text-2xl font-semibold">{formatInteger(data.projection)}</p>
              <p className="text-xs text-muted-foreground">
                Média diária: {data.dailyAverage.toFixed(2)} | Dias decorridos: {data.daysElapsed} /{" "}
                {data.daysInMonth}
              </p>
              {projectionStatusBadge(data.projectionStatus)}
            </div>
          </div>

          <div className="rounded-lg border border-border/70 bg-secondary/40 p-3">
            <p className="text-sm text-muted-foreground">
              Faturamento real do mês (planos + day use, com desconto aplicado)
            </p>
            <p className="text-xl font-semibold">{formatCurrency(data.totals.totalRevenue)}</p>
          </div>

          {data.estimatedRevenue != null ? (
            <div className="rounded-lg border border-border/70 bg-secondary/40 p-3">
              <p className="text-sm text-muted-foreground">
                Estimativa alternativa: planos vendidos x ticket médio configurado no Admin
              </p>
              <p className="text-xl font-semibold">{formatCurrency(data.estimatedRevenue)}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Comparação com mês anterior ({data.previousMonthKey})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Indicador</TableHead>
                <TableHead>Mês atual</TableHead>
                <TableHead>Mês anterior</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>Planos vendidos</TableCell>
                <TableCell>{formatInteger(data.comparison.current.plansSold)}</TableCell>
                <TableCell>{formatInteger(data.comparison.previous.plansSold)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Faturamento</TableCell>
                <TableCell>{formatCurrency(data.comparison.current.totalRevenue)}</TableCell>
                <TableCell>{formatCurrency(data.comparison.previous.totalRevenue)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Cancelamentos</TableCell>
                <TableCell>{formatInteger(data.comparison.current.cancellations)}</TableCell>
                <TableCell>{formatInteger(data.comparison.previous.cancellations)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Inscrições Gympass</TableCell>
                <TableCell>{formatInteger(data.comparison.current.gympassSignups)}</TableCell>
                <TableCell>{formatInteger(data.comparison.previous.gympassSignups)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Recuperação (R$)</TableCell>
                <TableCell>{formatCurrency(data.comparison.current.recoveryActionsRevenue)}</TableCell>
                <TableCell>{formatCurrency(data.comparison.previous.recoveryActionsRevenue)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Tendência diária do mês</CardTitle>
        </CardHeader>
        <CardContent>
          <TrendChart
            data={data.trend.map((point) => ({
              ...point,
              date: point.date.slice(8, 10),
            }))}
            xKey="date"
            lines={[
              { key: "plansSold", name: "Planos vendidos", color: "#fafafa" },
              { key: "totalRevenue", name: "Faturamento", color: "#a3a3a3" },
              { key: "cancellations", name: "Cancelamentos", color: "#525252" },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}
