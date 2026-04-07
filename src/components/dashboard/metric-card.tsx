import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type MetricCardProps = {
  title: string;
  value: string | number;
  subtitle?: React.ReactNode;
  className?: string;
  valueClassName?: string;
  subtitleClassName?: string;
  align?: "start" | "center";
};

export function MetricCard({
  title,
  value,
  subtitle,
  className,
  valueClassName,
  subtitleClassName,
  align = "start",
}: MetricCardProps) {
  return (
    <Card className={cn("h-full border-border/60 bg-card/80 shadow-sm", className)}>
      <CardHeader
        className={cn("min-h-[74px] pb-2", align === "center" && "items-center text-center")}
      >
        <CardTitle
          className={cn(
            "text-[0.7rem] leading-relaxed font-medium uppercase tracking-[0.14em] text-muted-foreground/90",
            align === "center" && "text-center",
          )}
        >
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent
        className={cn(
          "flex flex-1 flex-col justify-between gap-3",
          align === "center" && "items-center",
        )}
      >
        <p
          className={cn(
            "min-h-[2.7rem] text-[clamp(1.7rem,1.6vw,2.05rem)] leading-none font-semibold tracking-tight tabular-nums text-foreground",
            align === "center" && "w-full text-center",
            valueClassName,
          )}
        >
          {value}
        </p>
        {subtitle ? (
          <div
            className={cn(
              "text-xs leading-relaxed text-muted-foreground",
              align === "center" && "w-full text-center",
              subtitleClassName,
            )}
          >
            {subtitle}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
