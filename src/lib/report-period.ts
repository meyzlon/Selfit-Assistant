import {
  addDaysUtc,
  formatDateKey,
  formatMonthKey,
  getMonthBounds,
  getTodayKeyInSaoPaulo,
  parseDateKey,
} from "@/lib/date-utils";

export type ReportPeriod = "all" | "day" | "week" | "month" | "range";

export type ParsedReportPeriod = {
  period: ReportPeriod;
  dayKey: string;
  weekKey: string;
  monthKey: string;
  rangeStartKey: string;
  rangeEndKey: string;
  startDateKey?: string;
  endDateKey?: string;
};

type ParamSource =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

function getParam(source: ParamSource, key: string) {
  if (source instanceof URLSearchParams) {
    return source.get(key);
  }

  const value = source[key];
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function isDateKey(value: string | null | undefined) {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isMonthKey(value: string | null | undefined) {
  return !!value && /^\d{4}-\d{2}$/.test(value);
}

function isWeekKey(value: string | null | undefined) {
  return !!value && /^\d{4}-W\d{2}$/.test(value);
}

export function weekKeyFromDateKey(dateKey: string) {
  const date = parseDateKey(dateKey);
  const day = (date.getUTCDay() + 6) % 7;
  const thursday = addDaysUtc(date, 3 - day);
  const weekYear = thursday.getUTCFullYear();

  const jan4 = new Date(Date.UTC(weekYear, 0, 4));
  const jan4Day = (jan4.getUTCDay() + 6) % 7;
  const week1Monday = addDaysUtc(jan4, -jan4Day);
  const diffDays = Math.floor(
    (thursday.getTime() - week1Monday.getTime()) / (1000 * 60 * 60 * 24),
  );
  const weekNumber = Math.floor(diffDays / 7) + 1;

  return `${weekYear}-W${String(weekNumber).padStart(2, "0")}`;
}

export function weekBoundsFromWeekKey(weekKey: string) {
  if (!isWeekKey(weekKey)) return null;
  const [yearRaw, weekRaw] = weekKey.split("-W");
  const year = Number(yearRaw);
  const week = Number(weekRaw);
  if (!Number.isFinite(year) || !Number.isFinite(week) || week < 1 || week > 53) {
    return null;
  }

  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = (jan4.getUTCDay() + 6) % 7;
  const week1Monday = addDaysUtc(jan4, -jan4Day);
  const start = addDaysUtc(week1Monday, (week - 1) * 7);
  const end = addDaysUtc(start, 6);

  return {
    startDateKey: formatDateKey(start),
    endDateKey: formatDateKey(end),
  };
}

export function parseReportPeriod(source: ParamSource): ParsedReportPeriod {
  const todayKey = getTodayKeyInSaoPaulo();
  const defaultMonthKey = formatMonthKey(parseDateKey(todayKey));
  const defaultWeekKey = weekKeyFromDateKey(todayKey);
  const defaultMonthBounds = getMonthBounds(defaultMonthKey);
  const defaultRangeStart = formatDateKey(defaultMonthBounds.start);
  const defaultRangeEnd = formatDateKey(defaultMonthBounds.end);

  const rawPeriod = getParam(source, "period");
  const inferredPeriod: ReportPeriod =
    rawPeriod === "all" ||
    rawPeriod === "day" ||
    rawPeriod === "week" ||
    rawPeriod === "month" ||
    rawPeriod === "range"
      ? rawPeriod
      : isDateKey(getParam(source, "date"))
        ? "day"
        : isWeekKey(getParam(source, "week"))
          ? "week"
          : isMonthKey(getParam(source, "month"))
            ? "month"
            : isDateKey(getParam(source, "start")) || isDateKey(getParam(source, "end"))
              ? "range"
              : "month";

  const dayKey = isDateKey(getParam(source, "date"))
    ? (getParam(source, "date") as string)
    : todayKey;
  const weekKey = isWeekKey(getParam(source, "week"))
    ? (getParam(source, "week") as string)
    : defaultWeekKey;
  const monthKey = isMonthKey(getParam(source, "month"))
    ? (getParam(source, "month") as string)
    : defaultMonthKey;
  const rangeStartKey = isDateKey(getParam(source, "start"))
    ? (getParam(source, "start") as string)
    : defaultRangeStart;
  const rangeEndKey = isDateKey(getParam(source, "end"))
    ? (getParam(source, "end") as string)
    : defaultRangeEnd;

  if (inferredPeriod === "all") {
    return {
      period: inferredPeriod,
      dayKey,
      weekKey,
      monthKey,
      rangeStartKey,
      rangeEndKey,
    };
  }

  if (inferredPeriod === "day") {
    return {
      period: inferredPeriod,
      dayKey,
      weekKey,
      monthKey,
      rangeStartKey,
      rangeEndKey,
      startDateKey: dayKey,
      endDateKey: dayKey,
    };
  }

  if (inferredPeriod === "week") {
    const weekBounds = weekBoundsFromWeekKey(weekKey) ?? {
      startDateKey: dayKey,
      endDateKey: dayKey,
    };

    return {
      period: inferredPeriod,
      dayKey,
      weekKey,
      monthKey,
      rangeStartKey,
      rangeEndKey,
      startDateKey: weekBounds.startDateKey,
      endDateKey: weekBounds.endDateKey,
    };
  }

  if (inferredPeriod === "month") {
    const monthBounds = getMonthBounds(monthKey);
    return {
      period: inferredPeriod,
      dayKey,
      weekKey,
      monthKey,
      rangeStartKey,
      rangeEndKey,
      startDateKey: formatDateKey(monthBounds.start),
      endDateKey: formatDateKey(monthBounds.end),
    };
  }

  const start = parseDateKey(rangeStartKey);
  const end = parseDateKey(rangeEndKey);
  const [finalStart, finalEnd] = start <= end ? [start, end] : [end, start];

  return {
    period: inferredPeriod,
    dayKey,
    weekKey,
    monthKey,
    rangeStartKey: formatDateKey(finalStart),
    rangeEndKey: formatDateKey(finalEnd),
    startDateKey: formatDateKey(finalStart),
    endDateKey: formatDateKey(finalEnd),
  };
}
