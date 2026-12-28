import type { IncidentDetail, IncidentDuty, IncidentSummary } from '../model/api.gen.ts';
import { minutesBetween } from './moment.ts';
import type { SquareColor } from './square.ts';

export type IncidentState = IncidentSummary['state'];
export type MomentName = keyof IncidentDetail['times'];
export type MissingPart = IncidentDetail['missingToClose'][number];

export const INCIDENT_COLORS: Readonly<Record<IncidentState, SquareColor>> = { REPORTED: 'wait', DISMISSED: 'empty', OPEN: 'bad', RECOVERED: 'wait', CLOSED: 'ok' };
/** The usual order of an incident. When data was lost is about the data and not about the work, so it isn't one of them. */
export const MOMENTS: readonly MomentName[] = ['began', 'stopped', 'noticed', 'contained', 'restored'];
export const DATA_LOSS: MomentName = 'dataLostSince';
/** The rules of the server: the first of each pair is never after the second. */
const ORDER: readonly (readonly [MomentName, MomentName])[] = [
  ['began', 'noticed'],
  ['began', 'contained'],
  ['stopped', 'restored']
];

export function isBeingHandled({ state }: Pick<IncidentSummary, 'state'>): boolean {
  return state === 'OPEN' || state === 'RECOVERED';
}

/** Nothing can work again that never stopped, so without an outage there is no such time. */
export function withMoment(times: IncidentDetail['times'], name: MomentName, value: string | null): IncidentDetail['times'] {
  const next = { ...times, [name]: value };

  return next.stopped === null ? { ...next, restored: null } : next;
}

export type TimeProblem = { readonly kind: 'future' } | { readonly kind: 'order'; readonly earlier: MomentName; readonly later: MomentName };

/** What is wrong with one new time, next to the others that are known already. */
export function timeProblemOf(times: IncidentDetail['times'], name: MomentName, value: string | null, now: number): TimeProblem | null {
  if (value === null) return null;
  if (Date.parse(value) > now) return { kind: 'future' };

  const next = { ...times, [name]: value };
  // Data is lost up to the outage, or up to the moment when somebody noticed.
  const order = [...ORDER, ['dataLostSince', next.stopped === null ? 'noticed' : 'stopped'] as const];
  const wrong = order.filter((pair) => pair.includes(name)).find(([earlier, later]) => isAfter(next[earlier], next[later]));

  return wrong ? { kind: 'order', earlier: wrong[0], later: wrong[1] } : null;
}

function isAfter(earlier: string | null, later: string | null): boolean {
  return earlier !== null && later !== null && Date.parse(earlier) > Date.parse(later);
}

export type ClockState = Pick<IncidentDuty, 'deadline' | 'minutes' | 'state'>;

/** Minutes until the deadline. Negative when it has passed, and null for a duty without a number of hours. */
export function minutesLeft({ deadline }: Pick<ClockState, 'deadline'>, now: number): number | null {
  return deadline === null ? null : minutesBetween(new Date(now).toISOString(), deadline);
}

const CLOCK_SQUARES = 12;

/** How many of the squares of a clock are used up. */
export function usedSquares(duty: ClockState, now: number): { readonly used: number; readonly all: number } | null {
  const left = minutesLeft(duty, now);

  if (left === null || duty.minutes === null) return null;

  const used = Math.ceil(((duty.minutes - left) * CLOCK_SQUARES) / duty.minutes);

  return { used: Math.min(Math.max(used, 0), CLOCK_SQUARES), all: CLOCK_SQUARES };
}

/** Whoever leads it, from the form where a missing value is written down. */
export function partToEdit(missing: MissingPart, duties: readonly IncidentDuty[]): string {
  switch (missing) {
    case 'CONTAINED':
      return 'contained';
    case 'RESTORED':
      return 'restored';
    case 'CAUSE':
    case 'LESSONS':
      return 'cause';
    case 'CORRECTIONS':
      return 'correction';
    case 'PERSONAL_DATA':
      return 'personalData';
    case 'NOTIFICATIONS':
      return `duty/${duties.find(({ decision }) => decision === null)?.id ?? ''}`;
  }
}

const BETWEEN = ', ';

/** What came to a value that was empty or only got longer. Null for any other change, which needs both sides. */
export function addedTo(from: string | null, to: string | null): string | null {
  if (from === null) return to;

  return to?.startsWith(from + BETWEEN) ? to.slice(from.length + BETWEEN.length) : null;
}
