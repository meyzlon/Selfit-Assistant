"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Input } from "@/components/ui/input";

type DashboardFiltersProps = {
  period: "day" | "week" | "month";
  dateKey: string;
  monthKey: string;
};

export function DashboardFilters({
  period,
  dateKey,
  monthKey,
}: DashboardFiltersProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    router.push(`${pathname}?${params.toString()}`);
  }

  if (period === "month") {
    return (
      <Input
        type="month"
        value={monthKey}
        onChange={(event) => updateParam("month", event.target.value)}
        className="w-44"
      />
    );
  }

  return (
    <Input
      type="date"
      value={dateKey}
      onChange={(event) => updateParam("date", event.target.value)}
      className="w-44"
    />
  );
}
