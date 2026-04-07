"use client";

import { BarChart3, Download } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ReportPeriod = "all" | "day" | "week" | "month" | "range";

type ReportsFiltersProps = {
  period: ReportPeriod;
  dayKey: string;
  weekKey: string;
  monthKey: string;
  rangeStartKey: string;
  rangeEndKey: string;
};

export function ReportsFilters({
  period,
  dayKey,
  weekKey,
  monthKey,
  rangeStartKey,
  rangeEndKey,
}: ReportsFiltersProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  function setParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value == null || value === "") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    });
    router.push(`${pathname}?${params.toString()}`);
  }

  function onPeriodChange(value: string) {
    const next = value as ReportPeriod;
    if (next === "all") {
      setParams({
        period: "all",
        date: null,
        week: null,
        month: null,
        start: null,
        end: null,
      });
      return;
    }

    if (next === "day") {
      setParams({
        period: "day",
        date: dayKey,
        week: null,
        month: null,
        start: null,
        end: null,
      });
      return;
    }

    if (next === "week") {
      setParams({
        period: "week",
        date: null,
        week: weekKey,
        month: null,
        start: null,
        end: null,
      });
      return;
    }

    if (next === "month") {
      setParams({
        period: "month",
        date: null,
        week: null,
        month: monthKey,
        start: null,
        end: null,
      });
      return;
    }

    setParams({
      period: "range",
      date: null,
      week: null,
      month: null,
      start: rangeStartKey,
      end: rangeEndKey,
    });
  }

  function exportCsv() {
    const query = searchParams.toString();
    window.location.href = `/api/export/csv?${query}`;
  }

  function exportPowerBi() {
    const query = searchParams.toString();
    window.location.href = `/api/export/powerbi?${query}`;
  }

  return (
    <div className="rounded-xl border border-white/10 bg-card/60 p-4">
      <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-2">
            <Label>Período</Label>
            <Select value={period} onValueChange={onPeriodChange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todo período</SelectItem>
                <SelectItem value="day">Dia específico</SelectItem>
                <SelectItem value="week">Semana</SelectItem>
                <SelectItem value="month">Mês</SelectItem>
                <SelectItem value="range">Intervalo de datas</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {period === "day" ? (
            <div className="space-y-2">
              <Label>Data</Label>
              <Input
                type="date"
                value={dayKey}
                onChange={(event) => setParams({ date: event.target.value })}
              />
            </div>
          ) : null}

          {period === "week" ? (
            <div className="space-y-2">
              <Label>Semana</Label>
              <Input
                type="week"
                value={weekKey}
                onChange={(event) => setParams({ week: event.target.value })}
              />
            </div>
          ) : null}

          {period === "month" ? (
            <div className="space-y-2">
              <Label>Mês</Label>
              <Input
                type="month"
                value={monthKey}
                onChange={(event) => setParams({ month: event.target.value })}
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
                  onChange={(event) => setParams({ start: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Fim</Label>
                <Input
                  type="date"
                  value={rangeEndKey}
                  onChange={(event) => setParams({ end: event.target.value })}
                />
              </div>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={exportCsv}>
            <Download className="mr-2 h-4 w-4" />
            Exportar CSV
          </Button>
          <Button variant="outline" onClick={exportPowerBi}>
            <BarChart3 className="mr-2 h-4 w-4" />
            Exportar Power BI
          </Button>
        </div>
      </div>
    </div>
  );
}
