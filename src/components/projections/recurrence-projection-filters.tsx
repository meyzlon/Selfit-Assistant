"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Period = "week" | "month";

type RecurrenceProjectionFiltersProps = {
  period: Period;
  dateKey: string;
  monthKey: string;
};

export function RecurrenceProjectionFilters({
  period,
  dateKey,
  monthKey,
}: RecurrenceProjectionFiltersProps) {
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
    const next = value as Period;
    if (next === "week") {
      setParams({
        period: "week",
        date: dateKey,
        month: null,
      });
      return;
    }

    setParams({
      period: "month",
      month: monthKey,
      date: null,
    });
  }

  return (
    <div className="flex w-full flex-wrap items-center justify-end gap-2 rounded-xl border border-border/60 bg-card/70 p-2 md:w-auto">
      <Tabs value={period} onValueChange={onPeriodChange} className="w-full sm:w-auto">
        <TabsList className="grid w-full grid-cols-2 sm:w-[230px]">
          <TabsTrigger value="week">Semana</TabsTrigger>
          <TabsTrigger value="month">Mês</TabsTrigger>
        </TabsList>
      </Tabs>

      {period === "week" ? (
        <Input
          type="date"
          value={dateKey}
          onChange={(event) => setParams({ date: event.target.value })}
          className="h-9 w-full sm:w-44"
        />
      ) : (
        <Input
          type="month"
          value={monthKey}
          onChange={(event) => setParams({ month: event.target.value })}
          className="h-9 w-full sm:w-44"
        />
      )}
    </div>
  );
}
