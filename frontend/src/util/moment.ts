import { LOCALE } from '../constant/locale.ts';

const MINUTES_OF_HOUR = 60;
const MINUTES_OF_DAY = 24 * MINUTES_OF_HOUR;
const MINUTE_MS = 60_000;
const LOCAL: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' };

/** The time on the clock of the person, with the name of its zone, such as "27 Dec, 03:12 GMT+1". */
export function formatLocal(value: string): string {
  return new Date(value).toLocaleString(LOCALE, LOCAL);
}

const two = (value: number) => String(value).padStart(2, '0');

/** What a field for a day and a time shows. It has no zone, because it is always the one of the person. */
export function toLocalInput(value: string | null): string {
  if (value === null) return '';

  const moment = new Date(value);

  return `${moment.getFullYear()}-${two(moment.getMonth() + 1)}-${two(moment.getDate())}T${two(moment.getHours())}:${two(moment.getMinutes())}`;
}

/** The same moment for the server, or null for an empty or impossible one. */
export function fromLocalInput(value: string): string | null {
  const moment = new Date(value);

  return value === '' || Number.isNaN(moment.getTime()) ? null : moment.toISOString();
}

export function minutesBetween(from: string, to: string): number {
  return Math.floor((Date.parse(to) - Date.parse(from)) / MINUTE_MS);
}

/** Laws and contracts count hours, so 72 of them do not become three days. */
const DAYS_FROM = 4 * MINUTES_OF_DAY;

/** At most two units, because nobody counts the minutes of a week. */
export function formatDuration(minutes: number): string {
  const days = minutes < DAYS_FROM ? 0 : Math.floor(minutes / MINUTES_OF_DAY);
  const hours = Math.floor((minutes - days * MINUTES_OF_DAY) / MINUTES_OF_HOUR);
  const rest = minutes % MINUTES_OF_HOUR;

  if (days > 0) return [`${days} d`, hours > 0 && `${hours} h`].filter(Boolean).join(' ');

  return hours > 0 ? [`${hours} h`, rest > 0 && `${rest} min`].filter(Boolean).join(' ') : `${rest} min`;
}

/** The name of the zone of this computer, such as "GMT+1". */
export function zoneName(now: number): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZoneName: 'short' }).formatToParts(now).find(({ type }) => type === 'timeZoneName')?.value ?? '';
}
