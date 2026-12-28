import type { DutyRule } from '../model/api.gen.ts';

const MINUTES_OF_HOUR = 60;
const MINUTES_OF_DAY = 24 * MINUTES_OF_HOUR;
/** Laws say 72 hours and not three days. From a week on they count days. */
const DAYS_FROM = 7 * MINUTES_OF_DAY;

export type Unit = 'hours' | 'days' | 'soon';
/** A deadline as a person writes it. */
export type Deadline = { readonly unit: Unit; readonly amount: string };

export function toDeadline(minutes: DutyRule['minutes']): Deadline {
  if (minutes === null) return { unit: 'soon', amount: '' };

  const isDays = minutes >= DAYS_FROM && minutes % MINUTES_OF_DAY === 0;

  return isDays ? { unit: 'days', amount: String(minutes / MINUTES_OF_DAY) } : { unit: 'hours', amount: String(minutes / MINUTES_OF_HOUR) };
}

export function toMinutes({ unit, amount }: Deadline): number | null {
  return unit === 'soon' ? null : Math.round(Number(amount) * (unit === 'days' ? MINUTES_OF_DAY : MINUTES_OF_HOUR));
}

export function isDeadline(deadline: Deadline): boolean {
  return deadline.unit === 'soon' || Number(deadline.amount) > 0;
}

/** What a company has to know before the time starts: that data is affected, or only that it is an incident. */
export function startOf(startsAt: DutyRule['startsAt'], personalData: boolean): 'AWARE' | 'PERSONAL' | 'NOTICED' {
  return startsAt === 'AWARE' && personalData ? 'PERSONAL' : startsAt;
}
