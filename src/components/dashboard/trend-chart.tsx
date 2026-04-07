"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Button } from "@/components/ui/button";

type TrendChartProps = {
  data: Array<Record<string, string | number | null>>;
  xKey: string;
  lines: Array<{
    key: string;
    name: string;
    color: string;
    strokeDasharray?: string;
    strokeWidth?: number;
    opacity?: number;
  }>;
  enableSeriesToggles?: boolean;
};

export function TrendChart({
  data,
  xKey,
  lines,
  enableSeriesToggles = false,
}: TrendChartProps) {
  const [hiddenLineKeys, setHiddenLineKeys] = useState<string[]>([]);

  const visibleLines = useMemo(() => {
    const hiddenSet = new Set(hiddenLineKeys);
    return lines.filter((line) => !hiddenSet.has(line.key));
  }, [lines, hiddenLineKeys]);

  function toggleLine(lineKey: string) {
    setHiddenLineKeys((current) =>
      current.includes(lineKey)
        ? current.filter((key) => key !== lineKey)
        : [...current, lineKey],
    );
  }

  return (
    <div className="space-y-3">
      {enableSeriesToggles ? (
        <div className="flex flex-wrap gap-2">
          {lines.map((line) => {
            const isVisible = !hiddenLineKeys.includes(line.key);
            return (
              <Button
                key={line.key}
                type="button"
                size="xs"
                variant={isVisible ? "secondary" : "outline"}
                className="gap-1.5"
                onClick={() => toggleLine(line.key)}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: line.color, opacity: line.opacity ?? 1 }}
                />
                {line.name}
              </Button>
            );
          })}
        </div>
      ) : null}

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              dataKey={xKey}
              stroke="var(--muted-foreground)"
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            />
            <YAxis
              stroke="var(--muted-foreground)"
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: 12,
              }}
            />
            <Legend />
            {visibleLines.map((line) => (
              <Line
                key={line.key}
                type="monotone"
                dataKey={line.key}
                name={line.name}
                stroke={line.color}
                strokeWidth={line.strokeWidth ?? 2}
                strokeDasharray={line.strokeDasharray}
                strokeOpacity={line.opacity ?? 1}
                dot={false}
                activeDot={{ r: 4 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
