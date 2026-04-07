const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY_REGEX = /^\d{4}-\d{2}$/;

export function getTodayKeyInSaoPaulo() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function assertDateKey(dateKey: string) {
  if (!DATE_KEY_REGEX.test(dateKey)) {
    throw new Error("Data invalida. Use YYYY-MM-DD.");
  }
}

export function assertMonthKey(monthKey: string) {
  if (!MONTH_KEY_REGEX.test(monthKey)) {
    throw new Error("Mes invalido. Use YYYY-MM.");
  }
}

export function parseDateKey(dateKey: string) {
  assertDateKey(dateKey);
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function parseMonthKey(monthKey: string) {
  assertMonthKey(monthKey);
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1));
}

export function formatMonthKey(date: Date) {
  return date.toISOString().slice(0, 7);
}

export function addDaysUtc(date: Date, days: number) {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function getWeekBounds(dateKey: string) {
  const date = parseDateKey(dateKey);
  const day = date.getUTCDay();
  const diffFromMonday = (day + 6) % 7;
  const start = addDaysUtc(date, -diffFromMonday);
  const end = addDaysUtc(start, 6);

  return { start, end };
}

export function getMonthBounds(monthKey: string) {
  const start = parseMonthKey(monthKey);
  const [year, month] = monthKey.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = new Date(Date.UTC(year, month - 1, daysInMonth));

  return { start, end, daysInMonth };
}

export function getPreviousMonthKey(monthKey: string) {
  const date = parseMonthKey(monthKey);
  date.setUTCMonth(date.getUTCMonth() - 1);
  return formatMonthKey(date);
}
