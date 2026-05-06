"use client";

import { Loader2, Save } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/format";

type SalesSettings = {
  promotionalFirstMonthPrice: number;
  updatedAt: string;
};

type SalesSettingsManagerProps = {
  initialSettings: SalesSettings;
};

function parseNonNegativeFloat(value: string) {
  const normalized = value.replace(",", ".").trim();
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

export function SalesSettingsManager({
  initialSettings,
}: SalesSettingsManagerProps) {
  const [settings, setSettings] = useState(initialSettings);
  const [price, setPrice] = useState(String(initialSettings.promotionalFirstMonthPrice));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsSaving(true);

    try {
      const response = await fetch("/api/sales-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promotionalFirstMonthPrice: parseNonNegativeFloat(price),
        }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(payload.error ?? "Falha ao salvar configuracao de vendas.");
        return;
      }

      const updated = payload.settings as SalesSettings;
      setSettings({
        promotionalFirstMonthPrice: updated.promotionalFirstMonthPrice,
        updatedAt: updated.updatedAt,
      });
      setPrice(String(updated.promotionalFirstMonthPrice));
      setMessage("Valor promocional atualizado com sucesso.");
    } catch {
      setError("Erro de conexao ao salvar configuracao de vendas.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card className="border-white/10 bg-card/80">
      <CardHeader>
        <CardTitle>Configuracao de vendas</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2 md:max-w-sm">
            <Label htmlFor="promotionalFirstMonthPrice">
              Valor promocional do primeiro mes (R$)
            </Label>
            <Input
              id="promotionalFirstMonthPrice"
              type="number"
              min={0}
              step={0.01}
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground">
              Esse valor e usado no Registro Diario e no calculo de faturamento dos
              registros novos.
            </p>
          </div>

          <div className="rounded-md border border-border/70 bg-black/20 p-3 text-sm text-muted-foreground">
            <p>
              Valor promocional atual:{" "}
              <span className="font-medium text-foreground">
                {formatCurrency(settings.promotionalFirstMonthPrice)}
              </span>
            </p>
            <p className="text-xs">
              Ultima atualizacao: {new Date(settings.updatedAt).toLocaleString("pt-BR")}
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
                Salvar configuracao
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
