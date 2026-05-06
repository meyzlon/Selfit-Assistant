"use client";

import { Loader2, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { MetricCard } from "@/components/dashboard/metric-card";
import { ProgressBar } from "@/components/dashboard/progress-bar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { calculateMonthlyCommissionProjection } from "@/lib/commission-calculator";
import { formatCurrency } from "@/lib/format";

type CommissionMonthlyReport = {
  id?: string;
  month: string;
  revenueReceived: number;
  recoveredAmount: number;
  delinquencyPercent: number;
  npsScore: number;
  npsResponseRate: number;
  updatedAt?: string;
};

type FormState = {
  revenueReceived: string;
  recoveredAmount: string;
  delinquencyPercent: string;
  npsScore: string;
  npsResponseRate: string;
};

type CommissionSimulatorProps = {
  initialMonth: string;
  initialReport: CommissionMonthlyReport;
  canEdit: boolean;
};

function toFormState(report: CommissionMonthlyReport): FormState {
  return {
    revenueReceived: String(report.revenueReceived),
    recoveredAmount: String(report.recoveredAmount),
    delinquencyPercent: String(report.delinquencyPercent),
    npsScore: String(report.npsScore),
    npsResponseRate: String(report.npsResponseRate),
  };
}

function parseNumberInput(raw: string) {
  const normalized = raw.replace(",", ".").trim();
  if (!normalized) return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function impactTone(value: number) {
  if (value > 0) return "text-emerald-300";
  if (value < 0) return "text-red-300";
  return "text-muted-foreground";
}

function formatSignedCurrency(value: number) {
  if (value > 0) return `+${formatCurrency(value)}`;
  if (value < 0) return `-${formatCurrency(Math.abs(value))}`;
  return formatCurrency(0);
}

export function CommissionSimulator({
  initialMonth,
  initialReport,
  canEdit,
}: CommissionSimulatorProps) {
  const [month, setMonth] = useState(initialMonth);
  const [form, setForm] = useState<FormState>(() => toFormState(initialReport));
  const [reportMeta, setReportMeta] = useState<{
    id?: string;
    updatedAt?: string;
  }>({
    id: initialReport.id,
    updatedAt: initialReport.updatedAt,
  });
  const [isLoadingMonth, setIsLoadingMonth] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const inputValues = useMemo(
    () => ({
      revenueReceived: parseNumberInput(form.revenueReceived),
      recoveredAmount: parseNumberInput(form.recoveredAmount),
      delinquencyPercent: parseNumberInput(form.delinquencyPercent),
      npsScore: parseNumberInput(form.npsScore),
      npsResponseRate: parseNumberInput(form.npsResponseRate),
    }),
    [form],
  );
  const effectiveMonth = /^\d{4}-\d{2}$/.test(month) ? month : initialMonth;

  const projection = useMemo(
    () =>
      calculateMonthlyCommissionProjection({
        monthKey: effectiveMonth,
        ...inputValues,
      }),
    [effectiveMonth, inputValues],
  );

  useEffect(() => {
    let cancelled = false;

    async function loadMonth() {
      setIsLoadingMonth(true);
      setError(null);
      setMessage(null);

      try {
        const response = await fetch(`/api/commissions?month=${month}`);
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (!cancelled) {
            setError(payload.error ?? "Falha ao carregar dados do mes.");
          }
          return;
        }

        if (!cancelled && payload.report) {
          const report = payload.report as CommissionMonthlyReport;
          setForm(toFormState(report));
          setReportMeta({
            id: report.id,
            updatedAt: report.updatedAt,
          });
        }
      } catch {
        if (!cancelled) {
          setError("Erro de conexao ao carregar dados do mes.");
        }
      } finally {
        if (!cancelled) {
          setIsLoadingMonth(false);
        }
      }
    }

    if (/^\d{4}-\d{2}$/.test(month)) {
      loadMonth();
    }
    return () => {
      cancelled = true;
    };
  }, [month]);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) {
      setError("Somente admin pode salvar os dados mensais de comissao.");
      return;
    }

    setError(null);
    setMessage(null);
    setIsSaving(true);
    try {
      const response = await fetch("/api/commissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: effectiveMonth,
          ...inputValues,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Falha ao salvar dados.");
        return;
      }

      const report = payload.report as CommissionMonthlyReport;
      setReportMeta({
        id: report.id,
        updatedAt: report.updatedAt,
      });
      setMessage("Dados mensais salvos com sucesso.");
    } catch {
      setError("Erro de conexao ao salvar dados.");
    } finally {
      setIsSaving(false);
    }
  }

  const projectedNextBand = projection.projected.nextBand;
  const projectedNextBandLabel = projectedNextBand.nextBand?.label ?? "Faixa maxima";
  const projectedNextBandGap = projectedNextBand.amountToNextBand;
  const projectedBandProgress = projectedNextBand.progressToNextBandPercent;

  return (
    <div className="space-y-6">
      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Entrada mensal de dados</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
              <div className="space-y-2">
                <Label htmlFor="month">Mes (YYYY-MM)</Label>
                <Input
                  id="month"
                  type="month"
                  value={month}
                  onChange={(event) => {
                    if (event.target.value) {
                      setMonth(event.target.value);
                    }
                  }}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="revenueReceived">Faturamento recebido (R$)</Label>
                <Input
                  id="revenueReceived"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.revenueReceived}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, revenueReceived: event.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="recoveredAmount">Recuperado inadimplencia (R$)</Label>
                <Input
                  id="recoveredAmount"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.recoveredAmount}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, recoveredAmount: event.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="delinquencyPercent">Inadimplencia (%)</Label>
                <Input
                  id="delinquencyPercent"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={form.delinquencyPercent}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, delinquencyPercent: event.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="npsScore">NPS</Label>
                <Input
                  id="npsScore"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={form.npsScore}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, npsScore: event.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="npsResponseRate">Respostas NPS (%)</Label>
                <Input
                  id="npsResponseRate"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={form.npsResponseRate}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, npsResponseRate: event.target.value }))
                  }
                  required
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={isSaving || isLoadingMonth || !canEdit}>
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Salvar fechamento
                  </>
                )}
              </Button>
              {isLoadingMonth ? (
                <span className="text-xs text-muted-foreground">
                  Carregando dados do mes...
                </span>
              ) : null}
              {reportMeta.updatedAt ? (
                <span className="text-xs text-muted-foreground">
                  Ultima atualizacao:{" "}
                  {new Date(reportMeta.updatedAt).toLocaleString("pt-BR")}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Sem fechamento salvo para este mes.
                </span>
              )}
            </div>

            {!canEdit ? (
              <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-sm text-amber-200">
                Usuario sem permissao de escrita. A simulacao continua em tempo real,
                mas somente admin pode salvar.
              </p>
            ) : null}

            {error ? (
              <p className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}
            {message ? (
              <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2 text-sm text-emerald-300">
                {message}
              </p>
            ) : null}
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Comissao estimada no fechamento"
          value={formatCurrency(projection.projected.values.totalCommission)}
          subtitle={`Faixa: ${projection.projected.revenueBand.label}`}
        />
        <MetricCard
          title="Comissao acumulada ate agora"
          value={formatCurrency(projection.current.values.totalCommission)}
          subtitle={`Faixa atual: ${projection.current.revenueBand.label}`}
        />
        <MetricCard
          title="Falta para proxima faixa"
          value={
            projectedNextBandGap > 0
              ? formatCurrency(projectedNextBandGap)
              : "Ja na faixa maxima"
          }
          subtitle={`Proxima faixa: ${projectedNextBandLabel}`}
        />
        <MetricCard
          title="Ritmo de projecao do mes"
          value={
            projection.monthStatus === "current"
              ? `x${projection.paceMultiplier.toFixed(2)}`
              : projection.monthStatus === "past"
                ? "Mes fechado"
                : "Mes futuro"
          }
          subtitle={`${projection.daysElapsed}/${projection.daysInMonth} dias considerados`}
        />
      </div>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Subida de faixa de comissao</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">
              Faixa atual (projecao): {projection.projected.revenueBand.label}
            </span>
            <span className="text-muted-foreground">
              Proxima: {projectedNextBandLabel}
            </span>
          </div>
          <ProgressBar value={projectedBandProgress} />
          <p className="text-xs text-muted-foreground">
            Progresso para a proxima faixa: {projectedBandProgress.toFixed(1)}%
          </p>
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Detalhamento transparente da comissao</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Etapa</TableHead>
                <TableHead>Ate agora</TableHead>
                <TableHead>Projecao fechamento</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>Comissao base por faturamento</TableCell>
                <TableCell>{formatCurrency(projection.current.values.baseCommission)}</TableCell>
                <TableCell>{formatCurrency(projection.projected.values.baseCommission)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Comissao extra por recuperacao (10%)</TableCell>
                <TableCell>{formatCurrency(projection.current.values.recoveryCommission)}</TableCell>
                <TableCell>
                  {formatCurrency(projection.projected.values.recoveryCommission)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Impacto da inadimplencia</TableCell>
                <TableCell className={impactTone(projection.current.values.delinquencyImpact)}>
                  {formatSignedCurrency(projection.current.values.delinquencyImpact)}
                </TableCell>
                <TableCell className={impactTone(projection.projected.values.delinquencyImpact)}>
                  {formatSignedCurrency(projection.projected.values.delinquencyImpact)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Impacto do NPS</TableCell>
                <TableCell className={impactTone(projection.current.values.npsImpact)}>
                  {formatSignedCurrency(projection.current.values.npsImpact)}
                </TableCell>
                <TableCell className={impactTone(projection.projected.values.npsImpact)}>
                  {formatSignedCurrency(projection.projected.values.npsImpact)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Comissao total estimada</TableCell>
                <TableCell className="font-medium">
                  {formatCurrency(projection.current.values.totalCommission)}
                </TableCell>
                <TableCell className="font-medium">
                  {formatCurrency(projection.projected.values.totalCommission)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>

          <div className="mt-4 space-y-1 text-xs text-muted-foreground">
            <p>Regra geral: comissao baseada no dinheiro recebido (nao vendido).</p>
            <p>Pagamento esperado: no mes seguinte ao fechamento.</p>
            {!projection.current.recoveryRule.eligible ? (
              <p>
                Recuperacao abaixo de R$ 6.000: faltam{" "}
                {formatCurrency(
                  projection.current.recoveryRule.amountRecoveredMissingForEligibility,
                )}{" "}
                para habilitar a comissao extra de 10%.
              </p>
            ) : null}
            {!projection.current.npsRule.eligibleByResponseRate ? (
              <p>
                NPS neutro no calculo porque a taxa de respostas esta abaixo de 20%.
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
