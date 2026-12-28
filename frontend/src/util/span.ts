import { text } from '../text/text.ts';
import { formatDuration } from './moment.ts';

export const MINUTES = { minute: 1, hour: 60, day: 1_440, week: 10_080, month: 43_200 } as const;
export const UNITS = ['minutes', 'hours', 'days'] as const;
export type Unit = (typeof UNITS)[number];
/** A time as a person writes it. */
export type Span = { readonly amount: string; readonly unit: Unit };

const SIZE: Readonly<Record<Unit, number>> = { minutes: MINUTES.minute, hours: MINUTES.hour, days: MINUTES.day };
/** Longer than any answer about an outage. */
const LONGEST = 365 * MINUTES.day;

/** A target in one unit that a person would say, such as "4 hours". A measured time is exact and has two units. */
export function formatSpan(minutes: number): string {
  const words = text.spans;

  if (minutes === 0) return words.nothing;
  if (minutes % MINUTES.week === 0) return words.weeks(minutes / MINUTES.week);
  if (minutes % MINUTES.day === 0) return words.days(minutes / MINUTES.day);

  return minutes % MINUTES.hour === 0 ? words.hours(minutes / MINUTES.hour) : words.minutes(minutes);
}

/** Lost data as a time. Zero is the best result, so it is a word. */
export function formatLoss(minutes: number): string {
  return minutes === 0 ? text.spans.nothing : formatDuration(minutes);
}

export function toSpan(minutes: number | null): Span {
  if (minutes === null) return { amount: '', unit: 'hours' };

  const unit = UNITS.findLast((item) => minutes % SIZE[item] === 0 && minutes >= SIZE[item]) ?? 'minutes';

  return { amount: String(minutes / SIZE[unit]), unit };
}

/** Whole minutes, or null for something that is no time. */
export function fromSpan({ amount, unit }: Span): number | null {
  const count = Number(amount);
  const minutes = count * SIZE[unit];
  const isTime = amount.trim() !== '' && Number.isInteger(count) && count >= 0 && minutes <= LONGEST;

  return isTime ? minutes : null;
}
