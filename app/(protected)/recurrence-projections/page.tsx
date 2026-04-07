import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MetricCard } from "@/components/dashboard/metric-card";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { PageTitle } from "@/components/layout/page-title";
import { RecurrenceProjectionFilters } from "@/components/projections/recurrence-projection-filters";
import { Minus, ThumbsDown, ThumbsUp } from "lucide-react";
import { requirePageSession } from "@/lib/auth/session";
import {
  formatMonthKey,
  getTodayKeyInSaoPaulo,
  parseDateKey,
} from "@/lib/date-utils";
import { formatCurrency, formatDate, formatInteger } from "@/lib/format";
import {
  getMonthlyRecurrenceProjection,
  getWeeklyRecurrenceProjection,
} from "@/lib/recurrence-projection-service";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function parsePeriod(value?: string) {
  return value === "month" ? "month" : "week";
}

export default async function RecurrenceProjectionsPage({
  searchParams,
}: PageProps) {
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

  const data =
    period === "week"
      ? await getWeeklyRecurrenceProjection(session, selectedDate)
      : await getMonthlyRecurrenceProjection(session, selectedMonth);
  const hasActivityInPeriod = data.chart.some(
    (point) =>
      point.recurringSales > 0 ||
      point.cancellations > 0 ||
      point.recoveryActionsCount > 0,
  );
  const projectionChartData = data.chart.map((point) => ({
    ...point,
    date:
      period === "week"
        ? formatDate(point.date).slice(0, 5)
        : point.date.slice(8, 10),
  }));
  const recoveryChartData = data.recoveryChart.map((point) => ({
    ...point,
    date:
      period === "week"
        ? formatDate(point.date).slice(0, 5)
        : point.date.slice(8, 10),
  }));
  const hasRecoveryHistory =
    data.recoveryOverview.estimatedBaseDebtors > 0 ||
    data.recoveryOverview.recoveredActionsAllTime > 0;
  const recoveryUpdatedAtLabel = new Date(data.recoveryOverview.updatedAt).toLocaleString(
    "pt-BR",
    { timeZone: "America/Sao_Paulo" },
  );
  const targetComparisonData = data.chart.reduce<
    Array<
      (typeof data.chart)[number] & {
        date: string;
        cumulativeRecurringSales: number;
        cumulativeCancellations: number;
        cumulativeNetSales: number;
        cumulativeSalesProjection: number;
        cumulativeSalesTarget: number | null;
      }
    >
  >((acc, point) => {
    const previous = acc[acc.length - 1];
    const dayIndex = acc.length + 1;
    const cumulativeRecurringSales =
      (previous?.cumulativeRecurringSales ?? 0) + point.recurringSales;
    const cumulativeCancellations =
      (previous?.cumulativeCancellations ?? 0) + point.cancellations;
    const cumulativeNetSales = Math.max(
      0,
      cumulativeRecurringSales - cumulativeCancellations,
    );
    const cumulativeSalesProjection = Math.round(data.salesPacePerDay * dayIndex);
    const cumulativeSalesTarget =
      data.salesTarget != null
        ? Math.round((data.salesTarget / Math.max(1, data.daysInPeriod)) * dayIndex)
        : null;

    acc.push({
      ...point,
      date:
        period === "week"
          ? formatDate(point.date).slice(0, 5)
          : point.date.slice(8, 10),
      cumulativeRecurringSales,
      cumulativeCancellations,
      cumulativeNetSales,
      cumulativeSalesProjection,
      cumulativeSalesTarget,
    });

    return acc;
  }, []);
  const periodTargetLabel =
    period === "month" ? "Meta ideal do mês" : "Meta ideal da semana";
  const periodTargetCardTitle =
    period === "month" ? "Meta mensal de vendas" : "Meta semanal de vendas";
  const latestComparisonPoint = targetComparisonData[targetComparisonData.length - 1];
  const remainingToTargetGross =
    data.salesTarget != null
      ? Math.max(0, data.salesTarget - (latestComparisonPoint?.cumulativeRecurringSales ?? 0))
      : null;
  const remainingToTargetNet =
    data.salesTarget != null
      ? Math.max(0, data.salesTarget - (latestComparisonPoint?.cumulativeNetSales ?? 0))
      : null;
  const cancellationDrift =
    latestComparisonPoint?.cumulativeCancellations ?? 0;
  const projectedVsTargetPercent =
    data.salesTarget && data.salesTarget > 0
      ? (data.projectedSalesAtCurrentPace / data.salesTarget) * 100
      : null;
  const performanceStatus =
    projectedVsTargetPercent == null
      ? "neutral"
      : projectedVsTargetPercent >= 100
        ? "positive"
        : projectedVsTargetPercent >= 85
          ? "neutral"
          : "negative";
  const performanceMeta =
    performanceStatus === "positive"
      ? {
          label: "Estamos indo bem",
          description: `Ritmo atual projeta ${formatInteger(data.projectedSalesAtCurrentPace)} vendas para meta de ${formatInteger(data.salesTarget ?? 0)}.`,
          icon: ThumbsUp,
          tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
        }
      : performanceStatus === "negative"
        ? {
            label: "Estamos abaixo da meta",
            description: `Ritmo atual projeta ${formatInteger(data.projectedSalesAtCurrentPace)} de ${formatInteger(data.salesTarget ?? 0)} vendas.`,
            icon: ThumbsDown,
            tone: "border-red-500/30 bg-red-500/10 text-red-300",
          }
        : {
            label: "Estamos no neutro",
            description:
              data.salesTarget != null
                ? `Ritmo atual projeta ${formatInteger(data.projectedSalesAtCurrentPace)} de ${formatInteger(data.salesTarget)} vendas.`
                : "Defina uma meta para ativar o indicativo.",
            icon: Minus,
            tone: "border-sky-500/30 bg-sky-500/10 text-sky-300",
          };
  const performanceProgressTone =
    performanceStatus === "positive"
      ? "bg-emerald-400"
      : performanceStatus === "negative"
        ? "bg-red-400"
        : "bg-sky-400";
  const projectedVsTargetProgress =
    projectedVsTargetPercent != null
      ? Math.min(140, Math.max(0, projectedVsTargetPercent))
      : null;
  const targetCardDetails =
    data.salesTarget != null
      ? [
          {
            label: "Meta diária",
            value: formatInteger(data.dailySalesTarget ?? 0),
          },
          {
            label: "Projeção no período",
            value: formatInteger(data.projectedSalesAtCurrentPace),
          },
          {
            label: "Faltam no líquido",
            value: formatInteger(remainingToTargetNet ?? 0),
          },
        ]
      : [];
  const PerformanceIcon = performanceMeta.icon;

  return (
    <div className="space-y-6">
      <PageTitle
        title="Projeções de Recorrência"
        description={`Base: ${formatDate(data.startDateKey)} até ${formatDate(data.endDateKey)}.`}
        actions={
          <RecurrenceProjectionFilters
            period={period}
            dateKey={selectedDate}
            monthKey={selectedMonth}
          />
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 min-[1800px]:grid-cols-6">
        <MetricCard
          title="Vendas recorrentes"
          value={formatInteger(data.totals.recurringSales)}
          align="center"
        />
        <MetricCard
          title="Receita recorrente (sem cancel.)"
          value={formatCurrency(data.totals.grossRecurringRevenue)}
          align="center"
        />
        <MetricCard
          title="Recuperação (retenção)"
          value={formatCurrency(data.totals.recoveryActionsRevenue)}
          align="center"
          subtitle={`${formatInteger(data.totals.recoveryActionsCount)} ações no período`}
        />
        <MetricCard
          title="Receita projetada (líq. + recuperação)"
          value={formatCurrency(data.totals.projectedNetRevenueWithRecovery)}
          align="center"
          subtitle={
            <div className="space-y-1">
              <p className="text-[0.68rem] uppercase tracking-[0.12em] text-muted-foreground/90">
                {data.nextWindowLabel}
              </p>
              <p className="font-semibold tabular-nums text-foreground/95">
                {formatCurrency(data.nextWindowProjectedNetRevenue)}
              </p>
            </div>
          }
        />
        <MetricCard
          title="Impacto cancelamentos (bruto)"
          value={formatCurrency(data.totals.projectedCancellationImpact)}
          align="center"
        />
        <MetricCard
          title="Impacto líquido no caixa"
          value={formatCurrency(data.totals.projectedNetCancellationImpact)}
          align="center"
          subtitle="Impacto após compensar recuperação"
        />
        <MetricCard
          title="Taxa de cancelamento estimada"
          value={`${data.cancellationRatePercent.toFixed(2)}%`}
          align="center"
          subtitle={
            <div className="space-y-1">
              <p className="text-[0.68rem] uppercase tracking-[0.12em] text-muted-foreground/90">
                Ticket médio recorrente
              </p>
              <p className="font-semibold tabular-nums text-foreground/95">
                {formatCurrency(data.averageRecurringTicket)}
              </p>
            </div>
          }
        />
        <MetricCard
          title={periodTargetCardTitle}
          value={
            data.salesTarget != null
              ? formatInteger(data.salesTarget)
              : "Sem meta"
          }
          align="center"
          subtitleClassName="w-full text-left"
          subtitle={
            data.salesTarget != null
              ? (
                  <dl className="mx-auto w-full max-w-[15rem] space-y-1.5">
                    {targetCardDetails.map((item) => (
                      <div
                        key={item.label}
                        className="grid grid-cols-[1fr_auto] items-center gap-3"
                      >
                        <dt className="text-muted-foreground">{item.label}</dt>
                        <dd className="font-medium tabular-nums text-foreground/95">
                          {item.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )
              : "Defina a meta em Admin > Metas."
          }
        />
        <Card className="border-white/10 bg-card/80 sm:col-span-2 lg:col-span-3 min-[1800px]:col-span-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Indicativo do período
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div
              className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs ${performanceMeta.tone}`}
            >
              <PerformanceIcon className="h-3.5 w-3.5" />
              <span>{performanceMeta.label}</span>
            </div>
            <p className="text-sm text-muted-foreground">{performanceMeta.description}</p>
            {projectedVsTargetPercent != null ? (
              <div className="space-y-1.5">
                <div className="h-2 overflow-hidden rounded-full bg-muted/70">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${performanceProgressTone}`}
                    style={{ width: `${projectedVsTargetProgress}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Projeção vs meta:{" "}
                  <span className="font-medium tabular-nums text-foreground/95">
                    {projectedVsTargetPercent.toFixed(1)}%
                  </span>
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card className="border-white/10 bg-card/80">
        <CardHeader className="pb-3">
          <CardTitle>Recuperação de saldo devedor</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-md border border-border/70 bg-card/60 p-3 text-sm">
              <p className="text-xs text-muted-foreground">Saldo devedor atual</p>
              <p className="mt-1 font-semibold text-foreground">
                {formatInteger(data.recoveryOverview.debtorStudentsCount)}
              </p>
            </div>
            <div className="rounded-md border border-border/70 bg-card/60 p-3 text-sm">
              <p className="text-xs text-muted-foreground">Valor da ação atual</p>
              <p className="mt-1 font-semibold text-foreground">
                {formatCurrency(data.recoveryOverview.recoveryActionValue)}
              </p>
            </div>
            <div className="rounded-md border border-border/70 bg-card/60 p-3 text-sm">
              <p className="text-xs text-muted-foreground">Potencial no saldo atual</p>
              <p className="mt-1 font-semibold text-foreground">
                {formatCurrency(data.recoveryOverview.currentPotentialAmount)}
              </p>
            </div>
            <div className="rounded-md border border-border/70 bg-card/60 p-3 text-sm">
              <p className="text-xs text-muted-foreground">
                Arrecadado no período (retenção)
              </p>
              <p className="mt-1 font-semibold text-foreground">
                {formatCurrency(data.recoveryOverview.recoveredAmountInPeriod)}
              </p>
            </div>
            <div className="rounded-md border border-border/70 bg-card/60 p-3 text-sm">
              <p className="text-xs text-muted-foreground">
                Arrecadado até o momento (retenção)
              </p>
              <p className="mt-1 font-semibold text-foreground">
                {formatCurrency(data.recoveryOverview.recoveredAmountAllTime)}
              </p>
            </div>
            <div className="rounded-md border border-border/70 bg-card/60 p-3 text-sm">
              <p className="text-xs text-muted-foreground">Potencial total da base</p>
              <p className="mt-1 font-semibold text-foreground">
                {formatCurrency(data.recoveryOverview.basePotentialAmount)}
              </p>
            </div>
            <div className="rounded-md border border-border/70 bg-card/60 p-3 text-sm">
              <p className="text-xs text-muted-foreground">Base estimada de devedores</p>
              <p className="mt-1 font-semibold text-foreground">
                {formatInteger(data.recoveryOverview.estimatedBaseDebtors)}
              </p>
            </div>
            <div className="rounded-md border border-border/70 bg-card/60 p-3 text-sm">
              <p className="text-xs text-muted-foreground">
                Recuperações acumuladas (ações)
              </p>
              <p className="mt-1 font-semibold text-foreground">
                {formatInteger(data.recoveryOverview.recoveredActionsAllTime)}
              </p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Última atualização da configuração: {recoveryUpdatedAtLabel}.
          </p>
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Gráfico exclusivo: base devedora x recuperações</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <TrendChart
            data={recoveryChartData}
            xKey="date"
            lines={[
              {
                key: "estimatedBaseDebtors",
                name: "Base devedora estimada",
                color: "#9ca3af",
                strokeDasharray: "6 6",
                strokeWidth: 1.6,
              },
              {
                key: "cumulativeRecoveredActions",
                name: "Recuperados acumulados",
                color: "#22c55e",
              },
              {
                key: "estimatedRemainingDebtors",
                name: "Saldo devedor restante",
                color: "#60a5fa",
              },
            ]}
            enableSeriesToggles
          />
          {hasRecoveryHistory ? (
            <p className="text-xs text-muted-foreground">
              Potencial total da base:{" "}
              <span className="font-medium text-foreground">
                {formatCurrency(data.recoveryOverview.basePotentialAmount)}
              </span>{" "}
              | arrecadado até agora:{" "}
              <span className="font-medium text-foreground">
                {formatCurrency(data.recoveryOverview.recoveredAmountAllTime)}
              </span>{" "}
              | potencial ainda em aberto:{" "}
              <span className="font-medium text-foreground">
                {formatCurrency(data.recoveryOverview.currentPotentialAmount)}
              </span>
              .
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Sem histórico de recuperação para o período/base selecionados.
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Fluxo projetado: recorrência x cancelamento x recuperação</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <TrendChart
            data={projectionChartData}
            xKey="date"
            lines={[
              {
                key: "projectedNetRevenueWithRecovery",
                name: "Líquido com recuperação",
                color: "#60a5fa",
              },
              {
                key: "projectedRecurringRevenue",
                name: "Líquido sem recuperação",
                color: "#22c55e",
              },
              {
                key: "projectedCancellationImpact",
                name: "Impacto cancelamentos (bruto)",
                color: "#ef4444",
              },
              {
                key: "recoveryActionsRevenue",
                name: "Receita de recuperação",
                color: "#f59e0b",
              },
            ]}
            enableSeriesToggles
          />
          {!hasActivityInPeriod ? (
            <p className="text-xs text-muted-foreground">
              Sem registros no período selecionado para este gráfico.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Comparativo de meta x vendas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <TrendChart
            data={targetComparisonData}
            xKey="date"
            lines={[
              {
                key: "cumulativeRecurringSales",
                name: "Vendas acumuladas",
                color: "#22c55e",
              },
              {
                key: "cumulativeNetSales",
                name: "Vendas líquidas (após cancel.)",
                color: "#f59e0b",
              },
              {
                key: "cumulativeSalesProjection",
                name: "Projeção de vendas (acum.)",
                color: "#60a5fa",
              },
              {
                key: "cumulativeCancellations",
                name: "Cancelamentos acumulados",
                color: "#ef4444",
              },
              ...(data.salesTarget != null
                ? [
                    {
                      key: "cumulativeSalesTarget",
                      name: periodTargetLabel,
                      color: "#9ca3af",
                      strokeDasharray: "6 6",
                      strokeWidth: 1.5,
                      opacity: 0.65,
                    },
                  ]
                : []),
            ]}
            enableSeriesToggles
          />
          {data.salesTarget != null ? (
            <p className="text-xs text-muted-foreground">
              {periodTargetLabel} em {data.monthKey}: {formatInteger(data.salesTarget)}{" "}
              vendas | faltam {formatInteger(remainingToTargetGross ?? 0)} no bruto e{" "}
              {formatInteger(remainingToTargetNet ?? 0)} no líquido. Cancelamentos afastaram{" "}
              {formatInteger(cancellationDrift)} vendas do alvo até agora.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Sem meta de vendas cadastrada para {data.monthKey}. Configure em Admin &gt;
              Metas.
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Como a projeção é calculada</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Base recorrente usa somente planos padrão (Light, Plus e Mega Plus).
          </p>
          <p>
            Receita recorrente sem cancelamento = Light*119,90 + Plus*149,90 + Mega*159,90.
          </p>
          <p>
            Recuperação = quantidade de ações * valor da ação configurado no Admin.
          </p>
          <p>
            Taxa de cancelamento estimada = cancelamentos / max(1, vendas recorrentes do período).
          </p>
          <p>
            Líquido com recuperação = receita recorrente projetada - impacto de cancelamentos + recuperação.
          </p>
          <p>
            Gráfico 1: azul = líquido com recuperação; verde = líquido sem recuperação; vermelho = impacto bruto de cancelamentos; amarelo = recuperação.
          </p>
          <p>
            Gráfico 2 (meta): verde = vendas acumuladas, laranja = vendas líquidas após cancelamentos, vermelha = cancelamentos acumulados, cinza = meta acumulada ideal.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
