"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, formatInteger } from "@/lib/format";
import {
  DAY_USE_PRICE,
  GYMPASS_EQUIVALENT_SIGNUPS,
  GYMPASS_MONTHLY_EQUIVALENT_PRICE,
  LIGHT_PLAN_PRICE,
  LIGHT_MONTHLY_PLAN_PRICE,
  MEGA_PLUS_PLAN_PRICE,
  PLUS_MONTHLY_PLAN_PRICE,
  PLUS_PLAN_PRICE,
  calculateGympassEquivalentRevenue,
  calculateRevenueFromInputs,
} from "@/lib/metrics";
import { getTodayKeyInSaoPaulo } from "@/lib/date-utils";

type Collaborator = {
  id: string;
  name: string;
  email: string;
};

type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "COLLABORATOR";
};

type DailyReportState = {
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

const emptyForm: DailyReportState = {
  visitsPresential: 0,
  whatsappSalesChats: 0,
  lightPlansSold: 0,
  plusPlansSold: 0,
  megaPlusPlansSold: 0,
  lightMonthlyPlansSold: 0,
  plusMonthlyPlansSold: 0,
  plusFirstMonthOffer: false,
  megaFirstMonthOffer: false,
  dayuseSold: 0,
  cancellations: 0,
  gympassSignups: 0,
  notes: "",
};

type DailyReportFormProps = {
  session: SessionUser;
  collaborators: Collaborator[];
  firstMonthOfferPrice: number;
};

export function DailyReportForm({
  session,
  collaborators,
  firstMonthOfferPrice,
}: DailyReportFormProps) {
  const today = useMemo(() => getTodayKeyInSaoPaulo(), []);
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedUserId, setSelectedUserId] = useState(
    session.role === "ADMIN" ? collaborators[0]?.id ?? session.id : session.id,
  );
  const [form, setForm] = useState<DailyReportState>(emptyForm);
  const [existingReportId, setExistingReportId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canEdit = session.role === "ADMIN" || selectedDate === today;
  const plansSold =
    form.lightPlansSold +
    form.plusPlansSold +
    form.megaPlusPlansSold +
    form.lightMonthlyPlansSold +
    form.plusMonthlyPlansSold;
  const gympassEquivalentRevenue = calculateGympassEquivalentRevenue(form.gympassSignups);
  const revenuePreview = calculateRevenueFromInputs({
    lightPlansSold: form.lightPlansSold,
    plusPlansSold: form.plusPlansSold,
    megaPlusPlansSold: form.megaPlusPlansSold,
    lightMonthlyPlansSold: form.lightMonthlyPlansSold,
    plusMonthlyPlansSold: form.plusMonthlyPlansSold,
    plusDiscountApplied: form.plusFirstMonthOffer ? form.plusPlansSold : 0,
    megaDiscountApplied: form.megaFirstMonthOffer ? form.megaPlusPlansSold : 0,
    dayuseSold: form.dayuseSold,
    promotionalFirstMonthPrice: firstMonthOfferPrice,
  });

  useEffect(() => {
    let isCancelled = false;

    async function loadReport() {
      setIsLoading(true);
      setError(null);
      setMessage(null);

      try {
        const query = new URLSearchParams({ date: selectedDate });
        if (session.role === "ADMIN") {
          query.set("userId", selectedUserId);
        }

        const response = await fetch(`/api/daily-reports?${query.toString()}`);
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          if (!isCancelled) {
            setError(payload.error ?? "Falha ao carregar registro.");
            setExistingReportId(null);
            setForm(emptyForm);
          }
          return;
        }

        const report = payload.report;
        if (!isCancelled) {
          if (report) {
            setExistingReportId(report.id);
            const fallbackPlansSold = report.plansSold ?? 0;
            const hasBreakdown =
              (report.lightPlansSold ?? 0) > 0 ||
              (report.plusPlansSold ?? 0) > 0 ||
              (report.megaPlusPlansSold ?? 0) > 0;

            setForm({
              visitsPresential: report.visitsPresential,
              whatsappSalesChats: report.whatsappSalesChats,
              lightPlansSold: hasBreakdown ? (report.lightPlansSold ?? 0) : fallbackPlansSold,
              plusPlansSold: report.plusPlansSold ?? 0,
              megaPlusPlansSold: report.megaPlusPlansSold ?? 0,
              lightMonthlyPlansSold: report.lightMonthlyPlansSold ?? 0,
              plusMonthlyPlansSold: report.plusMonthlyPlansSold ?? 0,
              plusFirstMonthOffer: (report.plusDiscountApplied ?? 0) > 0,
              megaFirstMonthOffer: (report.megaDiscountApplied ?? 0) > 0,
              dayuseSold: report.dayuseSold,
              cancellations: report.cancellations,
              gympassSignups: report.gympassSignups,
              notes: report.notes ?? "",
            });
          } else {
            setExistingReportId(null);
            setForm(emptyForm);
          }
        }
      } catch {
        if (!isCancelled) {
          setError("Erro de conexão ao buscar registro.");
          setExistingReportId(null);
          setForm(emptyForm);
        }
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }

    if (selectedDate && selectedUserId) {
      loadReport();
    }

    return () => {
      isCancelled = true;
    };
  }, [selectedDate, selectedUserId, session.role]);

  function updateNumberField(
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
    const parsed = Number(rawValue);
    const value = Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (!canEdit) {
      setError("Colaborador pode editar apenas registro do dia atual.");
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch("/api/daily-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(session.role === "ADMIN" ? { userId: selectedUserId } : {}),
          date: selectedDate,
          ...form,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Falha ao salvar registro.");
        return;
      }

      setExistingReportId(payload.report?.id ?? null);
      setMessage(
        existingReportId
          ? "Registro atualizado com sucesso."
          : "Registro criado com sucesso.",
      );
    } catch {
      setError("Erro de conexão ao salvar registro.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card className="border-white/10 bg-card/80">
      <CardHeader>
        <CardTitle>
          {existingReportId ? "Editar Registro Diário" : "Novo Registro Diário"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="date">Data</Label>
              <Input
                id="date"
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
                required
              />
            </div>

            {session.role === "ADMIN" ? (
              <div className="space-y-2">
                <Label>Colaborador</Label>
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione colaborador" />
                  </SelectTrigger>
                  <SelectContent>
                    {collaborators.map((collaborator) => (
                      <SelectItem key={collaborator.id} value={collaborator.id}>
                        {collaborator.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Colaborador</Label>
                <Input value={session.name} disabled />
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="visitsPresential">Atend. presenciais</Label>
              <Input
                id="visitsPresential"
                type="number"
                min={0}
                value={form.visitsPresential}
                onChange={(event) =>
                  updateNumberField("visitsPresential", event.target.value)
                }
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="whatsappSalesChats">Atendimento WhatsApp</Label>
              <Input
                id="whatsappSalesChats"
                type="number"
                min={0}
                value={form.whatsappSalesChats}
                onChange={(event) =>
                  updateNumberField("whatsappSalesChats", event.target.value)
                }
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dayuseSold">
                Day use vendidos ({formatCurrency(DAY_USE_PRICE)})
              </Label>
              <Input
                id="dayuseSold"
                type="number"
                min={0}
                value={form.dayuseSold}
                onChange={(event) => updateNumberField("dayuseSold", event.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="gympassSignups">Inscrições Gympass</Label>
              <Input
                id="gympassSignups"
                type="number"
                min={0}
                value={form.gympassSignups}
                onChange={(event) =>
                  updateNumberField("gympassSignups", event.target.value)
                }
                required
              />
              <p className="text-xs text-muted-foreground">
                A cada {GYMPASS_EQUIVALENT_SIGNUPS} Gympass equivale a 1 mensalidade
                de {formatCurrency(GYMPASS_MONTHLY_EQUIVALENT_PRICE)}.
              </p>
              <p className="text-xs text-muted-foreground">
                Equivalência estimada no dia: {formatCurrency(gympassEquivalentRevenue)}.
              </p>
            </div>
          </div>


          <div className="rounded-lg border border-border/70 bg-black/20 p-4">
            <p className="mb-3 text-sm font-medium text-foreground">
              Planos vendidos no dia
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="lightPlansSold">
                  Light Padrão ({formatCurrency(LIGHT_PLAN_PRICE)})
                </Label>
                <Input
                  id="lightPlansSold"
                  type="number"
                  min={0}
                  value={form.lightPlansSold}
                  onChange={(event) =>
                    updateNumberField("lightPlansSold", event.target.value)
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="lightMonthlyPlansSold">
                  Light Mensal ({formatCurrency(LIGHT_MONTHLY_PLAN_PRICE)})
                </Label>
                <Input
                  id="lightMonthlyPlansSold"
                  type="number"
                  min={0}
                  value={form.lightMonthlyPlansSold}
                  onChange={(event) =>
                    updateNumberField("lightMonthlyPlansSold", event.target.value)
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="plusPlansSold">
                  Plus Padrão ({formatCurrency(PLUS_PLAN_PRICE)})
                </Label>
                <Input
                  id="plusPlansSold"
                  type="number"
                  min={0}
                  value={form.plusPlansSold}
                  onChange={(event) =>
                    updateNumberField("plusPlansSold", event.target.value)
                  }
                  required
                />
                <div className="flex items-center justify-between rounded-md border border-border/70 px-3 py-2">
                  <Label htmlFor="plus-first-month" className="text-xs text-muted-foreground">
                    Primeiro mês {formatCurrency(firstMonthOfferPrice)}
                  </Label>
                  <Switch
                    id="plus-first-month"
                    checked={form.plusFirstMonthOffer}
                    onCheckedChange={(checked) =>
                      setForm((prev) => ({ ...prev, plusFirstMonthOffer: checked }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="megaPlusPlansSold">
                  Mega Plus Padrão ({formatCurrency(MEGA_PLUS_PLAN_PRICE)})
                </Label>
                <Input
                  id="megaPlusPlansSold"
                  type="number"
                  min={0}
                  value={form.megaPlusPlansSold}
                  onChange={(event) =>
                    updateNumberField("megaPlusPlansSold", event.target.value)
                  }
                  required
                />
                <div className="flex items-center justify-between rounded-md border border-border/70 px-3 py-2">
                  <Label htmlFor="mega-first-month" className="text-xs text-muted-foreground">
                    Primeiro mês {formatCurrency(firstMonthOfferPrice)}
                  </Label>
                  <Switch
                    id="mega-first-month"
                    checked={form.megaFirstMonthOffer}
                    onCheckedChange={(checked) =>
                      setForm((prev) => ({ ...prev, megaFirstMonthOffer: checked }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="plusMonthlyPlansSold">
                  Plus Mensal ({formatCurrency(PLUS_MONTHLY_PLAN_PRICE)})
                </Label>
                <Input
                  id="plusMonthlyPlansSold"
                  type="number"
                  min={0}
                  value={form.plusMonthlyPlansSold}
                  onChange={(event) =>
                    updateNumberField("plusMonthlyPlansSold", event.target.value)
                  }
                  required
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="cancellations">Cancelamentos</Label>
              <Input
                id="cancellations"
                type="number"
                min={0}
                value={form.cancellations}
                onChange={(event) =>
                  updateNumberField("cancellations", event.target.value)
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Total de planos vendidos</Label>
              <Input value={formatInteger(plansSold)} disabled />
            </div>
            <div className="space-y-2">
              <Label>Faturamento do dia (planos + day use)</Label>
              <Input value={formatCurrency(revenuePreview.total)} disabled />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Observações</Label>
            <Textarea
              id="notes"
              value={form.notes}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, notes: event.target.value }))
              }
              placeholder="Notas sobre o dia (opcional)"
            />
          </div>

          {session.role !== "ADMIN" && !canEdit ? (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-sm text-amber-200">
              Regra ativa: colaborador pode editar apenas registros do dia atual.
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

          <div className="flex items-center gap-2">
            <Button type="submit" disabled={isSaving || isLoading || !canEdit}>
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : existingReportId ? (
                "Atualizar registro"
              ) : (
                "Salvar registro"
              )}
            </Button>
            {isLoading ? (
              <span className="text-sm text-muted-foreground">
                Carregando dados existentes...
              </span>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
