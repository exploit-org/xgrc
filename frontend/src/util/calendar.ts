const DAY_MS = 86_400_000;

/** Days are in UTC like on the server. They have the form 2026-12-25. */
export function toDay(moment: number): string {
  return new Date(moment).toISOString().slice(0, 10);
}

export function addDays(day: string, days: number): string {
  return toDay(Date.parse(day) + days * DAY_MS);
}

/** The last day of a shorter month stands for the days that it does not have, as on the server. */
export function addMonths(day: string, months: number): string {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  const lastOfMonth = new Date(Date.UTC(year, month + months, 0)).getUTCDate();

  return toDay(Date.UTC(year, month - 1 + months, Math.min(date, lastOfMonth)));
}

export function addYear(day: string): string {
  return addMonths(day, 12);
}

/** Negative when the day is over. A day is valid through its last moment. */
export function daysUntil(day: string, now: number): number {
  return Math.round((Date.parse(day) - Date.parse(toDay(now))) / DAY_MS);
}

export function isOver(day: string, now: number): boolean {
  return daysUntil(day, now) < 0;
}
