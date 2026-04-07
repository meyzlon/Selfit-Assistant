"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Period = "day" | "week" | "month";

type PeriodSwitcherProps = {
  period: Period;
};

export function PeriodSwitcher({ period }: PeriodSwitcherProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  function onChange(nextPeriod: string) {
    const value = nextPeriod as Period;
    const params = new URLSearchParams(searchParams.toString());
    params.set("period", value);

    if (value === "month") {
      params.delete("date");
    }
    if (value !== "month") {
      params.delete("month");
    }

    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <Tabs value={period} onValueChange={onChange}>
      <TabsList className="grid w-[240px] grid-cols-3">
        <TabsTrigger value="day">Dia</TabsTrigger>
        <TabsTrigger value="week">Semana</TabsTrigger>
        <TabsTrigger value="month">Mes</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
