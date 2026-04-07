"use client";

import { Loader2, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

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
import { formatInteger, formatPercent } from "@/lib/format";

type TargetItem = {
  id: string;
  month: string;
  targetPlansSold: number;
  targetWhatsappSalesChats: number | null;
  targetNewMemberships: number | null;
  targetConversionRate: number | null;
  averagePlanTicket: number | null;
  createdAt: string;
  updatedAt: string;
};

type TargetsManagerProps = {
  initialTargets: TargetItem[];
  defaultMonth: string;
};

type FormState = {
  targetPlansSold: string;
  targetWhatsappSalesChats: string;
  targetNewMemberships: string;
  targetConversionRate: string;
  averagePlanTicket: string;
};

const emptyForm: FormState = {
  targetPlansSold: "0",
  targetWhatsappSalesChats: "",
  targetNewMemberships: "",
  targetConversionRate: "",
  averagePlanTicket: "",
};

function toNullableNumber(value: string) {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function TargetsManager({ initialTargets, defaultMonth }: TargetsManagerProps) {
  const [month, setMonth] = useState(defaultMonth);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [targets, setTargets] = useState(initialTargets);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const existingTarget = useMemo(
    () => targets.find((target) => target.month === month) ?? null,
    [month, targets],
  );

  useEffect(() => {
    let isCancelled = false;

    async function fetchTarget() {
      setIsLoading(true);
      setError(null);
      setMessage(null);
      try {
        const response = await fetch(`/api/targets?month=${month}`);
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (!isCancelled) {
            setError(payload.error ?? "Falha ao carregar metas.");
          }
          return;
        }

        const target = payload.target as TargetItem | null;
        if (!isCancelled) {
          if (target) {
            setForm({
              targetPlansSold: String(target.targetPlansSold),
              targetWhatsappSalesChats:
                target.targetWhatsappSalesChats != null
                  ? String(target.targetWhatsappSalesChats)
                  : "",
              targetNewMemberships:
                target.targetNewMemberships != null
                  ? String(target.targetNewMemberships)
                  : "",
              targetConversionRate:
                target.targetConversionRate != null
                  ? String(Number((target.targetConversionRate * 100).toFixed(2)))
                  : "",
              averagePlanTicket:
                target.averagePlanTicket != null
                  ? String(target.averagePlanTicket)
                  : "",
            });

            setTargets((current) => {
              const withoutCurrent = current.filter((item) => item.id !== target.id);
              return [target, ...withoutCurrent].sort((a, b) =>
                b.month.localeCompare(a.month),
              );
            });
          } else {
            setForm(emptyForm);
          }
        }
      } catch {
        if (!isCancelled) {
          setError("Erro de conexao ao carregar metas.");
        }
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }

    if (month) {
      fetchTarget();
    }

    return () => {
      isCancelled = true;
    };
  }, [month]);

  async function saveTarget(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsSaving(true);

    try {
      const payload = {
        month,
        targetPlansSold: Number(form.targetPlansSold),
        targetWhatsappSalesChats: toNullableNumber(form.targetWhatsappSalesChats),
        targetNewMemberships: toNullableNumber(form.targetNewMemberships),
        targetConversionRate:
          form.targetConversionRate.trim() === ""
            ? undefined
            : Number(form.targetConversionRate) / 100,
        averagePlanTicket: toNullableNumber(form.averagePlanTicket),
      };

      const response = await fetch("/api/targets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(json.error ?? "Falha ao salvar meta.");
        return;
      }

      const target = json.target as TargetItem;
      setTargets((current) => {
        const withoutCurrent = current.filter((item) => item.id !== target.id);
        return [target, ...withoutCurrent].sort((a, b) => b.month.localeCompare(a.month));
      });
      setMessage("Meta mensal salva com sucesso.");
    } catch {
      setError("Erro de conexao ao salvar meta.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Configuracao mensal de metas</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveTarget} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="month">Mes (YYYY-MM)</Label>
                <Input
                  id="month"
                  type="month"
                  value={month}
                  onChange={(event) => setMonth(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="targetPlansSold">Meta planos vendidos</Label>
                <Input
                  id="targetPlansSold"
                  type="number"
                  min={0}
                  value={form.targetPlansSold}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, targetPlansSold: event.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="targetWhatsappSalesChats">
                  Meta atendimento WhatsApp (opcional)
                </Label>
                <Input
                  id="targetWhatsappSalesChats"
                  type="number"
                  min={0}
                  value={form.targetWhatsappSalesChats}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      targetWhatsappSalesChats: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="targetNewMemberships">
                  Meta vendas (opcional)
                </Label>
                <Input
                  id="targetNewMemberships"
                  type="number"
                  min={0}
                  value={form.targetNewMemberships}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      targetNewMemberships: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="targetConversionRate">
                  Meta conversao % (opcional)
                </Label>
                <Input
                  id="targetConversionRate"
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  value={form.targetConversionRate}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      targetConversionRate: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="averagePlanTicket">
                  Ticket medio plano (R$ opcional)
                </Label>
                <Input
                  id="averagePlanTicket"
                  type="number"
                  min={0}
                  step={0.01}
                  value={form.averagePlanTicket}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      averagePlanTicket: event.target.value,
                    }))
                  }
                />
              </div>
            </div>

            {existingTarget ? (
              <p className="text-xs text-muted-foreground">
                Editando meta existente para {month}. Ultima atualizacao:{" "}
                {new Date(existingTarget.updatedAt).toLocaleString("pt-BR")}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Nenhuma meta cadastrada para {month}. Um novo registro sera criado.
              </p>
            )}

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

            <Button type="submit" disabled={isSaving || isLoading}>
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Salvar meta
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Historico recente de metas</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mes</TableHead>
                <TableHead>Planos</TableHead>
                <TableHead>Atendimento WhatsApp</TableHead>
                <TableHead>Vendas</TableHead>
                <TableHead>Conversao alvo</TableHead>
                <TableHead>Ticket medio</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {targets.length ? (
                targets.map((target) => (
                  <TableRow key={target.id}>
                    <TableCell>{target.month}</TableCell>
                    <TableCell>{formatInteger(target.targetPlansSold)}</TableCell>
                    <TableCell>
                      {target.targetWhatsappSalesChats != null
                        ? formatInteger(target.targetWhatsappSalesChats)
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {target.targetNewMemberships != null
                        ? formatInteger(target.targetNewMemberships)
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {target.targetConversionRate != null
                        ? formatPercent(target.targetConversionRate * 100)
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {target.averagePlanTicket != null
                        ? `R$ ${target.averagePlanTicket.toFixed(2)}`
                        : "-"}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    Nenhuma meta cadastrada.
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
