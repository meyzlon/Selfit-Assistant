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
import { Textarea } from "@/components/ui/textarea";
import { getTodayKeyInSaoPaulo } from "@/lib/date-utils";
import { formatCurrency, formatDate, formatInteger } from "@/lib/format";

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

type RecoverySettingsState = {
  debtorStudentsCount: number;
  recoveryActionValue: number;
};

type RecoveryActionsFormProps = {
  session: SessionUser;
  collaborators: Collaborator[];
  initialRecoverySettings: RecoverySettingsState;
};

type RecoveryEntryPayload = {
  id: string;
  date: string;
  campaignTotalRecoveredCount: number;
  dailyRecoveredCount: number;
  recoveryActionUnitValue: number;
  recoveredAmount: number;
  notes: string;
  updatedAt: string;
};

function parseNonNegativeInt(rawValue: string) {
  const parsed = Number(rawValue);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
}

export function RecoveryActionsForm({
  session,
  collaborators,
  initialRecoverySettings,
}: RecoveryActionsFormProps) {
  const today = useMemo(() => getTodayKeyInSaoPaulo(), []);
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedUserId, setSelectedUserId] = useState(
    session.role === "ADMIN" ? collaborators[0]?.id ?? session.id : session.id,
  );

  const [settings, setSettings] =
    useState<RecoverySettingsState>(initialRecoverySettings);
  const [entryId, setEntryId] = useState<string | null>(null);
  const [formCampaignTotalRecoveredCount, setFormCampaignTotalRecoveredCount] =
    useState(0);
  const [previousTotalRecoveredCount, setPreviousTotalRecoveredCount] = useState(0);
  const [notes, setNotes] = useState("");
  const [hasDailyReport, setHasDailyReport] = useState(true);
  const [nextEntryDate, setNextEntryDate] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canEdit = session.role === "ADMIN" || selectedDate === today;
  const isTotalBelowPrevious =
    formCampaignTotalRecoveredCount < previousTotalRecoveredCount;
  const dailyRecoveredCount = Math.max(
    0,
    formCampaignTotalRecoveredCount - previousTotalRecoveredCount,
  );
  const recoveredAmountPreview =
    dailyRecoveredCount * settings.recoveryActionValue;

  useEffect(() => {
    let cancelled = false;

    async function loadRecoveryData() {
      setIsLoading(true);
      setError(null);
      setMessage(null);

      try {
        const query = new URLSearchParams({ date: selectedDate });
        if (session.role === "ADMIN") {
          query.set("userId", selectedUserId);
        }

        const response = await fetch(`/api/recovery-actions?${query.toString()}`);
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          if (!cancelled) {
            setError(payload.error ?? "Falha ao carregar ações de recuperação.");
          }
          return;
        }

        if (cancelled) return;

        const entry = payload.entry as RecoveryEntryPayload | null;
        const previousTotal = payload.previousTotalRecoveredCount ?? 0;
        const currentTotal = payload.currentTotalRecoveredCount ?? previousTotal;

        setEntryId(entry?.id ?? null);
        setPreviousTotalRecoveredCount(previousTotal);
        setFormCampaignTotalRecoveredCount(currentTotal);
        setNotes(entry?.notes ?? "");
        setHasDailyReport(Boolean(payload.hasDailyReport));
        setNextEntryDate(payload.nextEntryDate ?? null);
        setLastUpdatedAt(entry?.updatedAt ?? null);

        if (payload.recoverySettings) {
          setSettings({
            debtorStudentsCount:
              payload.recoverySettings.debtorStudentsCount ?? 0,
            recoveryActionValue: payload.recoverySettings.recoveryActionValue ?? 0,
          });
        }
      } catch {
        if (!cancelled) {
          setError("Erro de conexão ao carregar ações de recuperação.");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    if (selectedDate && selectedUserId) {
      loadRecoveryData();
    }

    return () => {
      cancelled = true;
    };
  }, [selectedDate, selectedUserId, session.role]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (!canEdit) {
      setError("Colaborador pode registrar recuperação apenas no dia atual.");
      return;
    }

    if (!hasDailyReport) {
      setError("Crie primeiro o Registro Diário desta data.");
      return;
    }

    if (isTotalBelowPrevious) {
      setError("O total acumulado não pode ser menor que o total anterior.");
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch("/api/recovery-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(session.role === "ADMIN" ? { userId: selectedUserId } : {}),
          date: selectedDate,
          campaignTotalRecoveredCount: formCampaignTotalRecoveredCount,
          notes,
        }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(payload.error ?? "Falha ao salvar ações de recuperação.");
        return;
      }

      const entry = payload.entry as RecoveryEntryPayload;
      setEntryId(entry.id);
      setPreviousTotalRecoveredCount(payload.previousTotalRecoveredCount ?? 0);
      setFormCampaignTotalRecoveredCount(entry.campaignTotalRecoveredCount);
      setNotes(entry.notes ?? "");
      setLastUpdatedAt(entry.updatedAt ?? null);

      if (payload.recoverySettings) {
        setSettings({
          debtorStudentsCount:
            payload.recoverySettings.debtorStudentsCount ?? settings.debtorStudentsCount,
          recoveryActionValue:
            payload.recoverySettings.recoveryActionValue ?? settings.recoveryActionValue,
        });
      }

      setMessage(
        entryId
          ? "Ação de recuperação atualizada com sucesso."
          : "Ação de recuperação registrada com sucesso.",
      );
    } catch {
      setError("Erro de conexão ao salvar ações de recuperação.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card className="border-white/10 bg-card/80">
      <CardHeader>
        <CardTitle>
          {entryId
            ? "Editar Ação de Recuperação"
            : "Nova Ação de Recuperação"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="recoveryDate">Data</Label>
              <Input
                id="recoveryDate"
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

          <div className="rounded-lg border border-border/70 bg-black/20 p-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="campaignTotalRecoveredCount">
                  Total recuperado acumulado (campanha)
                </Label>
                <Input
                  id="campaignTotalRecoveredCount"
                  type="number"
                  min={0}
                  value={formCampaignTotalRecoveredCount}
                  onChange={(event) =>
                    setFormCampaignTotalRecoveredCount(
                      parseNonNegativeInt(event.target.value),
                    )
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Total anterior acumulado</Label>
                <Input
                  value={formatInteger(previousTotalRecoveredCount)}
                  disabled
                />
              </div>

              <div className="space-y-2">
                <Label>Recuperações no dia (delta)</Label>
                <Input value={formatInteger(dailyRecoveredCount)} disabled />
              </div>

              <div className="space-y-2">
                <Label>Valor da ação (Admin)</Label>
                <Input value={formatCurrency(settings.recoveryActionValue)} disabled />
              </div>

              <div className="space-y-2">
                <Label>Valor recuperado no dia</Label>
                <Input value={formatCurrency(recoveredAmountPreview)} disabled />
              </div>

              <div className="space-y-2">
                <Label>Saldo devedor atual</Label>
                <Input value={formatInteger(settings.debtorStudentsCount)} disabled />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="recoveryNotes">Observações</Label>
            <Textarea
              id="recoveryNotes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Notas sobre a recuperação (opcional)"
            />
          </div>

          {nextEntryDate ? (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-sm text-amber-200">
              Existe um lançamento posterior em {formatDate(nextEntryDate)}. Para
              manter consistência, edite apenas a data mais recente.
            </p>
          ) : null}

          {!hasDailyReport ? (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-sm text-amber-200">
              Crie primeiro o Registro Diário desta data para poder registrar a
              recuperação.
            </p>
          ) : null}

          {isTotalBelowPrevious ? (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-sm text-amber-200">
              O total acumulado informado está abaixo do total anterior da campanha.
            </p>
          ) : null}

          {session.role !== "ADMIN" && !canEdit ? (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-sm text-amber-200">
              Regra ativa: colaborador pode editar apenas o dia atual.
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

          {lastUpdatedAt ? (
            <p className="text-xs text-muted-foreground">
              Última atualização: {new Date(lastUpdatedAt).toLocaleString("pt-BR")}
            </p>
          ) : null}

          <div className="flex items-center gap-2">
            <Button
              type="submit"
              disabled={
                isSaving ||
                isLoading ||
                !canEdit ||
                !hasDailyReport ||
                !!nextEntryDate ||
                isTotalBelowPrevious
              }
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : entryId ? (
                "Atualizar recuperação"
              ) : (
                "Salvar recuperação"
              )}
            </Button>

            {isLoading ? (
              <span className="text-sm text-muted-foreground">
                Carregando recuperação existente...
              </span>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
