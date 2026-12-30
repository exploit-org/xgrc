import { LOCALE } from '../constant/locale.ts';
import { text } from '../text/text.ts';

const DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };
const MOMENT: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' };

export function formatDay(value: string): string {
  return new Date(value).toLocaleDateString(LOCALE, DAY);
}

/** Farther away than this, a day needs its year. */
const YEAR_AFTER_DAYS = 200;

/** A day of the next weeks or the last ones, such as "3 Jan". */
export function formatNearDay(value: string, now: number): string {
  const isNear = Math.abs(Date.parse(value) - now) < YEAR_AFTER_DAYS * DAY_MS;

  return new Date(value).toLocaleDateString(LOCALE, isNear ? { ...DAY, year: undefined } : DAY);
}

/** Evidence has times in UTC, so everybody reads the same time. */
export function formatMoment(value: string): string {
  return `${new Date(value).toLocaleString(LOCALE, MOMENT)} UTC`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY_MS = 24 * HOUR;
/** After two days nobody counts hours, and after a month nobody counts days. */
const HOURS_UNTIL = 48 * HOUR;
const DAYS_UNTIL = 31 * DAY_MS;

/** How long ago something happened, such as "2 hours ago", or the day when it was long ago. */
export function formatAgo(value: string, now: number): string {
  const age = Math.max(0, now - Date.parse(value));

  if (age >= DAYS_UNTIL) return formatDay(value);

  if (age < MINUTE) return text.common.justNow;

  const format = new Intl.RelativeTimeFormat(LOCALE);

  if (age < HOUR) return format.format(-Math.floor(age / MINUTE), 'minute');

  return age < HOURS_UNTIL ? format.format(-Math.floor(age / HOUR), 'hour') : format.format(-Math.floor(age / DAY_MS), 'day');
}

/** The month of a review or a report, such as "December 2026". */
export function formatMonth(value: string): string {
  return new Date(value).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric', timeZone: 'UTC' });
}
