"use client";

import { Loader2, Save } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency, formatInteger } from "@/lib/format";

type RecoverySettings = {
  debtorStudentsCount: number;
  recoveryActionValue: number;
  updatedAt: string;
};

type RecoveryActionsManagerProps = {
  initialSettings: RecoverySettings;
};

type FormState = {
  debtorStudentsCount: string;
  recoveryActionValue: string;
};

function parseNonNegativeInt(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
}

function parseNonNegativeFloat(value: string) {
  const normalized = value.replace(",", ".").trim();
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

export function RecoveryActionsManager({ initialSettings }: RecoveryActionsManagerProps) {
  const [settings, setSettings] = useState(initialSettings);
  const [form, setForm] = useState<FormState>({
    debtorStudentsCount: String(initialSettings.debtorStudentsCount),
    recoveryActionValue: String(initialSettings.recoveryActionValue),
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const previewValue =
    parseNonNegativeInt(form.debtorStudentsCount) *
    parseNonNegativeFloat(form.recoveryActionValue);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsSaving(true);

    try {
      const response = await fetch("/api/recovery-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          debtorStudentsCount: parseNonNegativeInt(form.debtorStudentsCount),
          recoveryActionValue: parseNonNegativeFloat(form.recoveryActionValue),
        }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(payload.error ?? "Falha ao salvar ações de recuperação.");
        return;
      }

      const updated = payload.settings as RecoverySettings;
      setSettings({
        debtorStudentsCount: updated.debtorStudentsCount,
        recoveryActionValue: updated.recoveryActionValue,
        updatedAt: updated.updatedAt,
      });
      setForm({
        debtorStudentsCount: String(updated.debtorStudentsCount),
        recoveryActionValue: String(updated.recoveryActionValue),
      });
      setMessage("Configuração de recuperação salva com sucesso.");
    } catch {
      setError("Erro de conexão ao salvar ações de recuperação.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card className="border-white/10 bg-card/80">
      <CardHeader>
        <CardTitle>Ações de recuperação</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="debtorStudentsCount">
                Alunos com saldo devedor
              </Label>
              <Input
                id="debtorStudentsCount"
                type="number"
                min={0}
                step={1}
                value={form.debtorStudentsCount}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    debtorStudentsCount: event.target.value,
                  }))
                }
                required
              />
              <p className="text-xs text-muted-foreground">
                Esse número também se ajusta automaticamente quando você salva
                recuperações na aba dedicada de recuperação.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="recoveryActionValue">Valor da ação (R$)</Label>
              <Input
                id="recoveryActionValue"
                type="number"
                min={0}
                step={0.01}
                value={form.recoveryActionValue}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    recoveryActionValue: event.target.value,
                  }))
                }
                required
              />
            </div>
          </div>

          <div className="rounded-md border border-border/70 bg-black/20 p-3 text-sm text-muted-foreground">
            <p>
              Saldo devedor atual:{" "}
              <span className="font-medium text-foreground">
                {formatInteger(settings.debtorStudentsCount)}
              </span>
            </p>
            <p>
              Valor da ação atual:{" "}
              <span className="font-medium text-foreground">
                {formatCurrency(settings.recoveryActionValue)}
              </span>
            </p>
            <p>
              Potencial no saldo atual:{" "}
              <span className="font-medium text-foreground">
                {formatCurrency(previewValue)}
              </span>
            </p>
            <p className="text-xs">
              Última atualização: {new Date(settings.updatedAt).toLocaleString("pt-BR")}
            </p>
          </div>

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

          <Button type="submit" disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Salvando...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Salvar configuração
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
