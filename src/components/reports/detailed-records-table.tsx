"use client";

import { Loader2, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, formatDate, formatInteger } from "@/lib/format";
import {
  DAY_USE_PRICE,
  LIGHT_PLAN_PRICE,
  LIGHT_MONTHLY_PLAN_PRICE,
  MEGA_PLUS_PLAN_PRICE,
  PLUS_MONTHLY_PLAN_PRICE,
  PLUS_PLAN_PRICE,
  calculateRevenueFromInputs,
} from "@/lib/metrics";
import { getMonthBounds } from "@/lib/date-utils";
import { weekBoundsFromWeekKey, weekKeyFromDateKey } from "@/lib/report-period";

type TablePeriod = "all" | "day" | "week" | "month" | "range";
type TableViewMode = "summary" | "detailed";

export type DetailedRecordRow = {
  id: string;
  date: string;
  collaborator: string;
  visitsPresential: number;
  whatsappSalesChats: number;
  lightPlansSold: number;
  plusPlansSold: number;
  megaPlusPlansSold: number;
  lightMonthlyPlansSold: number;
  plusMonthlyPlansSold: number;
  plusDiscountApplied: number;
  megaDiscountApplied: number;
  firstMonthOfferUnitPrice: number;
  plansSold: number;
  dayuseSold: number;
  cancellations: number;
  gympassSignups: number;
  recoveryActionsCount: number;
  recoveryActionUnitValue: number;
  recoveryActionsRevenue: number;
  totalRevenue: number;
  notes: string;
};

type DetailedRecordsTableProps = {
  rows: DetailedRecordRow[];
  isAdmin: boolean;
  monthlyTargetsByMonth: Record<string, number>;
  promotionalFirstMonthPrice: number;
};

type EditFormState = {
  date: string;
  visitsPresential: number;
  whatsappSalesChats: number;
  lightPlansSold: number;
  plusPlansSold: number;
  megaPlusPlansSold: number;
  lightMonthlyPlansSold: number;
  plusMonthlyPlansSold: number;
  plusFirstMonthOffer: boolean;
  megaFirstMonthOffer: boolean;
  dayuseSold: number;
  cancellations: number;
  gympassSignups: number;
  notes: string;
};

function rowToEditForm(row: DetailedRecordRow): EditFormState {
  return {
    date: row.date,
    visitsPresential: row.visitsPresential,
    whatsappSalesChats: row.whatsappSalesChats,
    lightPlansSold: row.lightPlansSold,
    plusPlansSold: row.plusPlansSold,
    megaPlusPlansSold: row.megaPlusPlansSold,
    lightMonthlyPlansSold: row.lightMonthlyPlansSold,
    plusMonthlyPlansSold: row.plusMonthlyPlansSold,
    plusFirstMonthOffer: row.plusDiscountApplied > 0,
    megaFirstMonthOffer: row.megaDiscountApplied > 0,
    dayuseSold: row.dayuseSold,
    cancellations: row.cancellations,
    gympassSignups: row.gympassSignups,
    notes: row.notes ?? "",
  };
}

export function DetailedRecordsTable({
  rows,
  isAdmin,
  monthlyTargetsByMonth,
  promotionalFirstMonthPrice,
}: DetailedRecordsTableProps) {
  const router = useRouter();
  const sortedDateKeys = useMemo(
    () => [...new Set(rows.map((row) => row.date))].sort(),
    [rows],
  );
  const firstDateKey = sortedDateKeys[0] ?? "";
  const lastDateKey = sortedDateKeys[sortedDateKeys.length - 1] ?? "";

  const [period, setPeriod] = useState<TablePeriod>("all");
  const [dayKey, setDayKey] = useState(lastDateKey);
  const [weekKey, setWeekKey] = useState(
    lastDateKey ? weekKeyFromDateKey(lastDateKey) : "",
  );
  const [monthKey, setMonthKey] = useState(lastDateKey.slice(0, 7));
  const [rangeStartKey, setRangeStartKey] = useState(firstDateKey);
  const [rangeEndKey, setRangeEndKey] = useState(lastDateKey);
  const [collaboratorFilter, setCollaboratorFilter] = useState("all");
  const [viewMode, setViewMode] = useState<TableViewMode>("summary");
  const [editingRow, setEditingRow] = useState<DetailedRecordRow | null>(null);
  const [editForm, setEditForm] = useState<EditFormState | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const collaboratorOptions = useMemo(
    () =>
      [...new Set(rows.map((row) => row.collaborator))].sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
      ),
    [rows],
  );
  const collaboratorsPerDate = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const row of rows) {
      const current = map.get(row.date) ?? new Set<string>();
      current.add(row.collaborator);
      map.set(row.date, current);
    }
    return new Map<string, number>(
      [...map.entries()].map(([date, collaborators]) => [date, collaborators.size]),
    );
  }, [rows]);
  const dailyTargetByDate = useMemo(() => {
    const map = new Map<string, number | null>();
    for (const [date, collaboratorsCount] of collaboratorsPerDate.entries()) {
      const monthKey = date.slice(0, 7);
      const monthlyTarget = monthlyTargetsByMonth[monthKey];
      if (monthlyTarget == null) {
        map.set(date, null);
        continue;
      }

      const { daysInMonth } = getMonthBounds(monthKey);
      const teamDailyTarget = monthlyTarget / Math.max(1, daysInMonth);
      const collaboratorDailyTarget = Math.ceil(
        teamDailyTarget / Math.max(1, collaboratorsCount),
      );
      map.set(date, collaboratorDailyTarget);
    }
    return map;
  }, [collaboratorsPerDate, monthlyTargetsByMonth]);

  const filteredRows = useMemo(() => {
    const collaboratorScopedRows =
      collaboratorFilter === "all"
        ? rows
        : rows.filter((row) => row.collaborator === collaboratorFilter);

    if (period === "all") {
      return collaboratorScopedRows;
    }

    if (period === "day") {
      return dayKey
        ? collaboratorScopedRows.filter((row) => row.date === dayKey)
        : collaboratorScopedRows;
    }

    if (period === "week") {
      const bounds = weekBoundsFromWeekKey(weekKey);
      if (!bounds) {
        return collaboratorScopedRows;
      }
      return collaboratorScopedRows.filter(
        (row) =>
          row.date >= bounds.startDateKey && row.date <= bounds.endDateKey,
      );
    }

    if (period === "month") {
      return monthKey
        ? collaboratorScopedRows.filter((row) => row.date.slice(0, 7) === monthKey)
        : collaboratorScopedRows;
    }

    if (!rangeStartKey && !rangeEndKey) {
      return collaboratorScopedRows;
    }

    const start = rangeStartKey || rangeEndKey;
    const end = rangeEndKey || rangeStartKey;
    if (!start || !end) {
      return collaboratorScopedRows;
    }
    const [finalStart, finalEnd] = start <= end ? [start, end] : [end, start];
    return collaboratorScopedRows.filter(
      (row) => row.date >= finalStart && row.date <= finalEnd,
    );
  }, [
    collaboratorFilter,
    dayKey,
    monthKey,
    period,
    rangeEndKey,
    rangeStartKey,
    rows,
    weekKey,
  ]);
  const filteredSummary = useMemo(
    () =>
      filteredRows.reduce(
        (acc, row) => {
          const baseRevenue = Math.max(0, row.totalRevenue - row.recoveryActionsRevenue);
          acc.attendances += row.visitsPresential + row.whatsappSalesChats;
          acc.plansSold += row.plansSold;
          acc.cancellations += row.cancellations;
          acc.gympass += row.gympassSignups;
          acc.recoveryActions += row.recoveryActionsCount;
          acc.baseRevenue += baseRevenue;
          acc.recoveryRevenue += row.recoveryActionsRevenue;
          acc.totalRevenue += row.totalRevenue;
          return acc;
        },
        {
          attendances: 0,
          plansSold: 0,
          cancellations: 0,
          gympass: 0,
          recoveryActions: 0,
          baseRevenue: 0,
          recoveryRevenue: 0,
          totalRevenue: 0,
        },
      ),
    [filteredRows],
  );
  const totalColumns =
    12 + (viewMode === "detailed" ? 10 : 0) + (isAdmin ? 1 : 0);

  function resetTableFilters() {
    setPeriod("all");
    setDayKey(lastDateKey);
    setWeekKey(lastDateKey ? weekKeyFromDateKey(lastDateKey) : "");
    setMonthKey(lastDateKey.slice(0, 7));
    setRangeStartKey(firstDateKey);
    setRangeEndKey(lastDateKey);
    setCollaboratorFilter("all");
  }

  function updateEditNumberField(
    field:
      | "visitsPresential"
      | "whatsappSalesChats"
      | "lightPlansSold"
      | "plusPlansSold"
      | "megaPlusPlansSold"
      | "lightMonthlyPlansSold"
      | "plusMonthlyPlansSold"
      | "dayuseSold"
      | "cancellations"
      | "gympassSignups",
    rawValue: string,
  ) {
    if (!editForm) return;
    const parsed = Number(rawValue);
    const value = Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
    setEditForm((prev) => (prev ? { ...prev, [field]: value } : prev));
  }

  function startEdit(row: DetailedRecordRow) {
    setFeedback(null);
    setEditingRow(row);
    setEditForm(rowToEditForm(row));
  }

  function closeEdit() {
    if (isSavingEdit) return;
    setEditingRow(null);
    setEditForm(null);
  }

  async function onSaveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingRow || !editForm) return;

    setIsSavingEdit(true);
    setFeedback(null);

    try {
      const response = await fetch(`/api/daily-reports/${editingRow.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        setFeedback({
          type: "error",
          message: payload.error ?? "Falha ao atualizar registro.",
        });
        return;
      }

      setFeedback({ type: "success", message: "Registro atualizado com sucesso." });
      setEditingRow(null);
      setEditForm(null);
      router.refresh();
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao atualizar registro." });
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function onDelete(row: DetailedRecordRow) {
    const confirmed = window.confirm(
      `Excluir registro de ${row.collaborator} em ${formatDate(row.date)}?`,
    );
    if (!confirmed) return;

    setDeletingId(row.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/daily-reports/${row.id}`, {
        method: "DELETE",
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        setFeedback({
          type: "error",
          message: payload.error ?? "Falha ao excluir registro.",
        });
        return;
      }

      setFeedback({ type: "success", message: "Registro excluído com sucesso." });
      router.refresh();
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao excluir registro." });
    } finally {
      setDeletingId(null);
    }
  }

  const editRevenuePreview = useMemo(() => {
    if (!editForm) return null;
    return calculateRevenueFromInputs({
      lightPlansSold: editForm.lightPlansSold,
      plusPlansSold: editForm.plusPlansSold,
      megaPlusPlansSold: editForm.megaPlusPlansSold,
      lightMonthlyPlansSold: editForm.lightMonthlyPlansSold,
      plusMonthlyPlansSold: editForm.plusMonthlyPlansSold,
      plusDiscountApplied: editForm.plusFirstMonthOffer ? editForm.plusPlansSold : 0,
      megaDiscountApplied: editForm.megaFirstMonthOffer
        ? editForm.megaPlusPlansSold
        : 0,
      dayuseSold: editForm.dayuseSold,
      promotionalFirstMonthPrice,
      recoveryActionsRevenue: editingRow?.recoveryActionsRevenue ?? 0,
    });
  }, [editForm, editingRow, promotionalFirstMonthPrice]);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-white/10 bg-black/20 p-4">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="min-w-0 space-y-2">
            <Label>Período da tabela</Label>
            <Select value={period} onValueChange={(value) => setPeriod(value as TablePeriod)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todo período</SelectItem>
                <SelectItem value="day">Dia específico</SelectItem>
                <SelectItem value="week">Semana</SelectItem>
                <SelectItem value="month">Mês</SelectItem>
                <SelectItem value="range">Intervalo</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="min-w-0 space-y-2">
            <Label>Visualização</Label>
            <Select
              value={viewMode}
              onValueChange={(value) => setViewMode(value as TableViewMode)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="summary">Resumo</SelectItem>
                <SelectItem value="detailed">Detalhado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="min-w-0 space-y-2">
            <Label>Colaborador</Label>
            <Select value={collaboratorFilter} onValueChange={setCollaboratorFilter}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos colaboradores</SelectItem>
                {collaboratorOptions.map((collaborator) => (
                  <SelectItem key={collaborator} value={collaborator}>
                    {collaborator}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {period === "day" ? (
            <div className="min-w-0 space-y-2">
              <Label>Data</Label>
              <Input
                type="date"
                value={dayKey}
                onChange={(event) => setDayKey(event.target.value)}
              />
            </div>
          ) : null}

          {period === "week" ? (
            <div className="min-w-0 space-y-2">
              <Label>Semana</Label>
              <Input
                type="week"
                value={weekKey}
                onChange={(event) => setWeekKey(event.target.value)}
              />
            </div>
          ) : null}

          {period === "month" ? (
            <div className="min-w-0 space-y-2">
              <Label>Mês</Label>
              <Input
                type="month"
                value={monthKey}
                onChange={(event) => setMonthKey(event.target.value)}
              />
            </div>
          ) : null}

          {period === "range" ? (
            <>
              <div className="space-y-2">
                <Label>Início</Label>
                <Input
                  type="date"
                  value={rangeStartKey}
                  onChange={(event) => setRangeStartKey(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Fim</Label>
                <Input
                  type="date"
                  value={rangeEndKey}
                  onChange={(event) => setRangeEndKey(event.target.value)}
                />
              </div>
            </>
          ) : null}

          <div className="flex items-end justify-start xl:justify-end">
            <Button type="button" variant="outline" onClick={resetTableFilters}>
              Limpar filtro
            </Button>
          </div>
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          Mostrando {formatInteger(filteredRows.length)} registro(s) de{" "}
          {formatInteger(rows.length)}.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Indicador diário:{" "}
          <span className="inline-block h-0 w-0 border-x-[5px] border-b-[8px] border-x-transparent border-b-emerald-400 align-middle" />{" "}
          acima/na meta,{" "}
          <span className="inline-block h-0 w-0 border-x-[5px] border-t-[8px] border-x-transparent border-t-red-400 align-middle" />{" "}
          abaixo da meta,{" "}
          <span className="inline-block h-2 w-2 rounded-full bg-slate-400 align-middle" />{" "}
          sem meta cadastrada.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Faturamento total = receita base (planos + day use) + valor de recuperação.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-md border border-border/60 bg-card/60 p-2 text-xs">
            <p className="text-muted-foreground">Atendimentos / Planos</p>
            <p className="font-medium text-foreground">
              {formatInteger(filteredSummary.attendances)} / {formatInteger(filteredSummary.plansSold)}
            </p>
          </div>
          <div className="rounded-md border border-border/60 bg-card/60 p-2 text-xs">
            <p className="text-muted-foreground">Receita base</p>
            <p className="font-medium text-foreground">
              {formatCurrency(filteredSummary.baseRevenue)}
            </p>
          </div>
          <div className="rounded-md border border-border/60 bg-card/60 p-2 text-xs">
            <p className="text-muted-foreground">Recuperação (retenção)</p>
            <p className="font-medium text-foreground">
              {formatCurrency(filteredSummary.recoveryRevenue)} ({formatInteger(filteredSummary.recoveryActions)} ações)
            </p>
          </div>
          <div className="rounded-md border border-border/60 bg-card/60 p-2 text-xs">
            <p className="text-muted-foreground">Faturamento total</p>
            <p className="font-medium text-foreground">
              {formatCurrency(filteredSummary.totalRevenue)}
            </p>
          </div>
          <div className="rounded-md border border-border/60 bg-card/60 p-2 text-xs">
            <p className="text-muted-foreground">Cancelamentos / Gympass</p>
            <p className="font-medium text-foreground">
              {formatInteger(filteredSummary.cancellations)} / {formatInteger(filteredSummary.gympass)}
            </p>
          </div>
        </div>
      </div>

      {feedback ? (
        <p
          className={
            feedback.type === "success"
              ? "rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2 text-sm text-emerald-300"
              : "rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive"
          }
        >
          {feedback.message}
        </p>
      ) : null}

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Colaborador</TableHead>
              <TableHead>Indicador</TableHead>
              <TableHead>Atendimentos (total)</TableHead>
              {viewMode === "detailed" ? <TableHead>Presencial</TableHead> : null}
              {viewMode === "detailed" ? <TableHead>Atend. WhatsApp</TableHead> : null}
              {viewMode === "detailed" ? <TableHead>Light</TableHead> : null}
              {viewMode === "detailed" ? <TableHead>Plus</TableHead> : null}
              {viewMode === "detailed" ? <TableHead>Mega Plus</TableHead> : null}
              {viewMode === "detailed" ? <TableHead>Light Mensal</TableHead> : null}
              {viewMode === "detailed" ? <TableHead>Plus Mensal</TableHead> : null}
              {viewMode === "detailed" ? <TableHead>Desc. Plus</TableHead> : null}
              {viewMode === "detailed" ? <TableHead>Desc. Mega</TableHead> : null}
              <TableHead>Planos</TableHead>
              {viewMode === "detailed" ? <TableHead>Day use</TableHead> : null}
              <TableHead>Cancelamentos</TableHead>
              <TableHead>Gympass</TableHead>
              <TableHead>Recuperações</TableHead>
              <TableHead>Valor recuperação</TableHead>
              <TableHead>Receita base</TableHead>
              <TableHead>Faturamento</TableHead>
              <TableHead>Observações</TableHead>
              {isAdmin ? <TableHead className="text-right">Ações</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.length ? (
              filteredRows.map((row) => {
                const dailyTarget = dailyTargetByDate.get(row.date) ?? null;
                const attendances = row.visitsPresential + row.whatsappSalesChats;
                const baseRevenue = Math.max(0, row.totalRevenue - row.recoveryActionsRevenue);
                const indicator =
                  dailyTarget == null
                    ? { tone: "none", label: "Sem meta cadastrada" as const }
                    : row.plansSold >= dailyTarget
                      ? { tone: "up", label: "Acima/na meta diária" as const }
                      : { tone: "down", label: "Abaixo da meta diária" as const };

                return (
                  <TableRow key={row.id}>
                    <TableCell>{formatDate(row.date)}</TableCell>
                    <TableCell>{row.collaborator}</TableCell>
                    <TableCell className="text-center">
                      <span
                        className="inline-flex h-5 w-5 items-center justify-center"
                        title={
                          dailyTarget != null
                            ? `${indicator.label} | Planos: ${formatInteger(row.plansSold)} | Meta: ${formatInteger(dailyTarget)}`
                            : indicator.label
                        }
                        aria-label={indicator.label}
                      >
                        {indicator.tone === "up" ? (
                          <span className="inline-block h-0 w-0 border-x-[6px] border-b-[10px] border-x-transparent border-b-emerald-400" />
                        ) : indicator.tone === "down" ? (
                          <span className="inline-block h-0 w-0 border-x-[6px] border-t-[10px] border-x-transparent border-t-red-400" />
                        ) : (
                          <span className="inline-block h-2 w-2 rounded-full bg-slate-400" />
                        )}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span>{formatInteger(attendances)}</span>
                        <span className="text-[10px] text-muted-foreground">
                          Presencial: {formatInteger(row.visitsPresential)}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          WhatsApp: {formatInteger(row.whatsappSalesChats)}
                        </span>
                      </div>
                    </TableCell>
                    {viewMode === "detailed" ? (
                      <TableCell>{formatInteger(row.visitsPresential)}</TableCell>
                    ) : null}
                    {viewMode === "detailed" ? (
                      <TableCell>{formatInteger(row.whatsappSalesChats)}</TableCell>
                    ) : null}
                    {viewMode === "detailed" ? (
                      <TableCell>{formatInteger(row.lightPlansSold)}</TableCell>
                    ) : null}
                    {viewMode === "detailed" ? (
                      <TableCell>{formatInteger(row.plusPlansSold)}</TableCell>
                    ) : null}
                    {viewMode === "detailed" ? (
                      <TableCell>{formatInteger(row.megaPlusPlansSold)}</TableCell>
                    ) : null}
                    {viewMode === "detailed" ? (
                      <TableCell>{formatInteger(row.lightMonthlyPlansSold)}</TableCell>
                    ) : null}
                    {viewMode === "detailed" ? (
                      <TableCell>{formatInteger(row.plusMonthlyPlansSold)}</TableCell>
                    ) : null}
                    {viewMode === "detailed" ? (
                      <TableCell>{formatInteger(row.plusDiscountApplied)}</TableCell>
                    ) : null}
                    {viewMode === "detailed" ? (
                      <TableCell>{formatInteger(row.megaDiscountApplied)}</TableCell>
                    ) : null}
                    <TableCell>{formatInteger(row.plansSold)}</TableCell>
                    {viewMode === "detailed" ? (
                      <TableCell>{formatInteger(row.dayuseSold)}</TableCell>
                    ) : null}
                    <TableCell>{formatInteger(row.cancellations)}</TableCell>
                    <TableCell>{formatInteger(row.gympassSignups)}</TableCell>
                    <TableCell>{formatInteger(row.recoveryActionsCount)}</TableCell>
                    <TableCell>{formatCurrency(row.recoveryActionsRevenue)}</TableCell>
                    <TableCell>{formatCurrency(baseRevenue)}</TableCell>
                    <TableCell>{formatCurrency(row.totalRevenue)}</TableCell>
                    <TableCell className="max-w-72 truncate">{row.notes || "-"}</TableCell>
                    {isAdmin ? (
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => startEdit(row)}
                          >
                            <Pencil className="mr-1 h-3.5 w-3.5" />
                            Editar
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            disabled={deletingId === row.id}
                            onClick={() => onDelete(row)}
                          >
                            {deletingId === row.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={totalColumns} className="text-muted-foreground">
                  Sem registros para o filtro da tabela.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!editingRow} onOpenChange={(open) => (!open ? closeEdit() : null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto border-white/10 bg-card/95 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Editar registro</DialogTitle>
            <DialogDescription>
               Atualize os dados do histórico de vendas e atendimentos.
            </DialogDescription>
          </DialogHeader>

          {editingRow && editForm ? (
            <form onSubmit={onSaveEdit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Data</Label>
                  <Input
                    type="date"
                    value={editForm.date}
                    onChange={(event) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, date: event.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Colaborador</Label>
                  <Input value={editingRow.collaborator} disabled />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="space-y-2">
                  <Label>Atend. presenciais</Label>
                  <Input
                    type="number"
                    min={0}
                    value={editForm.visitsPresential}
                    onChange={(event) =>
                      updateEditNumberField("visitsPresential", event.target.value)
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Atendimento WhatsApp</Label>
                  <Input
                    type="number"
                    min={0}
                    value={editForm.whatsappSalesChats}
                    onChange={(event) =>
                      updateEditNumberField("whatsappSalesChats", event.target.value)
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Day use ({formatCurrency(DAY_USE_PRICE)})</Label>
                  <Input
                    type="number"
                    min={0}
                    value={editForm.dayuseSold}
                    onChange={(event) => updateEditNumberField("dayuseSold", event.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Inscrições Gympass</Label>
                  <Input
                    type="number"
                    min={0}
                    value={editForm.gympassSignups}
                    onChange={(event) =>
                      updateEditNumberField("gympassSignups", event.target.value)
                    }
                    required
                  />
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Ações de recuperação são gerenciadas na aba dedicada de recuperação.
              </p>

              <div className="rounded-lg border border-border/70 bg-black/20 p-4">
                <p className="mb-3 text-sm font-medium text-foreground">
                  Planos vendidos
                </p>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-2">
                      <Label>Light Padrão ({formatCurrency(LIGHT_PLAN_PRICE)})</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editForm.lightPlansSold}
                      onChange={(event) =>
                        updateEditNumberField("lightPlansSold", event.target.value)
                      }
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>
                      Light Mensal ({formatCurrency(LIGHT_MONTHLY_PLAN_PRICE)})
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      value={editForm.lightMonthlyPlansSold}
                      onChange={(event) =>
                        updateEditNumberField("lightMonthlyPlansSold", event.target.value)
                      }
                      required
                    />
                  </div>

                  <div className="space-y-2">
                      <Label>Plus Padrão ({formatCurrency(PLUS_PLAN_PRICE)})</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editForm.plusPlansSold}
                      onChange={(event) =>
                        updateEditNumberField("plusPlansSold", event.target.value)
                      }
                      required
                    />
                    <div className="flex items-center justify-between rounded-md border border-border/70 px-3 py-2">
                      <Label className="text-xs text-muted-foreground">
                        Primeiro mês {formatCurrency(promotionalFirstMonthPrice)}
                      </Label>
                      <Switch
                        checked={editForm.plusFirstMonthOffer}
                        onCheckedChange={(checked) =>
                          setEditForm((prev) =>
                            prev ? { ...prev, plusFirstMonthOffer: checked } : prev,
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                      <Label>Mega Plus Padrão ({formatCurrency(MEGA_PLUS_PLAN_PRICE)})</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editForm.megaPlusPlansSold}
                      onChange={(event) =>
                        updateEditNumberField("megaPlusPlansSold", event.target.value)
                      }
                      required
                    />
                    <div className="flex items-center justify-between rounded-md border border-border/70 px-3 py-2">
                      <Label className="text-xs text-muted-foreground">
                        Primeiro mês {formatCurrency(promotionalFirstMonthPrice)}
                      </Label>
                      <Switch
                        checked={editForm.megaFirstMonthOffer}
                        onCheckedChange={(checked) =>
                          setEditForm((prev) =>
                            prev ? { ...prev, megaFirstMonthOffer: checked } : prev,
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Plus Mensal ({formatCurrency(PLUS_MONTHLY_PLAN_PRICE)})</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editForm.plusMonthlyPlansSold}
                      onChange={(event) =>
                        updateEditNumberField("plusMonthlyPlansSold", event.target.value)
                      }
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label>Cancelamentos</Label>
                  <Input
                    type="number"
                    min={0}
                    value={editForm.cancellations}
                    onChange={(event) =>
                      updateEditNumberField("cancellations", event.target.value)
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Total de planos</Label>
                  <Input
                    value={formatInteger(
                      editForm.lightPlansSold +
                        editForm.plusPlansSold +
                        editForm.megaPlusPlansSold +
                        editForm.lightMonthlyPlansSold +
                        editForm.plusMonthlyPlansSold,
                    )}
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label>Faturamento estimado</Label>
                  <Input value={formatCurrency(editRevenuePreview?.total ?? 0)} disabled />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Observações</Label>
                <Textarea
                  value={editForm.notes}
                  onChange={(event) =>
                    setEditForm((prev) =>
                      prev ? { ...prev, notes: event.target.value } : prev,
                    )
                  }
                  placeholder="Notas sobre o registro (opcional)"
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={closeEdit}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSavingEdit}>
                  {isSavingEdit ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    "Salvar alterações"
                  )}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
