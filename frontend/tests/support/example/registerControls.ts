import type { Owner, StepItem, Target } from '../../../src/model/api.gen.ts';
import { addMonths, toDay } from '../../../src/util/calendar.ts';
import { CHECKS, fixesFor } from './catalog.ts';
import { IncidentViews } from './incidentViews.ts';
import { PEOPLE, type ExamplePerson } from './people.ts';
import { gapsOf } from './recovery.ts';
import { ReviewViews } from './reviewViews.ts';
import type { States } from './states.ts';

type Gap = ReturnType<typeof gapsOf>[number];
type Failures = readonly StepItem[] | null;

const READER = { ...PEOPLE.dana } as ExamplePerson;
const NONE = new URLSearchParams();
const YEAR = 12;
const CHECK_OF_GAP: Readonly<Record<Gap, string>> = {
  NOT_ANSWERED: 'register.recovery-targets-recorded',
  OUTDATED: 'register.recovery-targets-current',
  NOT_TESTED: 'register.recovery-tested',
  TOO_SLOW: 'register.recovery-in-time',
  LOSS_TOO_LARGE: 'register.recovery-loss',
  NEED_TOO_SLOW: 'register.recovery-dependencies'
};

/** An item without an ID stands for a whole list in which nothing is recorded yet. */
export const isWholeList = ({ target }: StepItem) => target.id === '';

/** One failure, with the words of its check in the catalog. */
function itemOf(checkId: string, target: Target, name: string, owner: Owner | null = null, detail: string | null = null): StepItem {
  const { action, care } = CHECKS.find(({ id }) => id === checkId)!;

  return { target, name, action, detail, fixes: fixesFor(checkId, null), care, owner, ownOwner: owner, since: null, waiting: false };
}

function recovery(states: States, ...gaps: readonly Gap[]): Failures {
  const systems = states.company.systems.all().filter(({ state }) => !state.closed && state.audited);

  if (systems.length === 0) return gaps.map((gap) => itemOf(CHECK_OF_GAP[gap], { kind: 'SYSTEM', id: '' }, ''));

  return systems.flatMap(({ id, state }) =>
    gapsOf(states, id)
      .filter((gap) => gaps.includes(gap))
      .map((gap) => ({ ...itemOf(CHECK_OF_GAP[gap], { kind: 'SYSTEM', id }, state.name, state.owner), owner: states.ownerOfSystem(id) }))
  );
}

function incidents(states: States, checkId: string, fails: (incident: ReturnType<IncidentViews['page']>['incidents'][number]) => boolean): Failures {
  const { incidents: all } = new IncidentViews(states, () => { throw new Error('No task is needed here'); }).page(NONE, READER);

  return all.length === 0 ? null : all.filter(fails).map(({ id, title, lead }) => itemOf(checkId, { kind: 'INCIDENT', id }, title.text ?? id, lead));
}

function confirmed({ company, now }: States): Failures {
  const until = company.incidents.statements.map(({ to }) => to).toSorted().at(-1);

  return until !== undefined && until > addMonths(toDay(now), -YEAR) ? [] : [itemOf('register.incidents-confirmed', { kind: 'INCIDENT', id: '' }, '')];
}

function reviews(states: States): Failures {
  const views = new ReviewViews(states, READER);
  const all = views.list();
  const open = all.find(({ state }) => state !== 'CLOSED');
  const isCurrent = all.some(({ state, startedAt }) => state === 'CLOSED' && startedAt > addMonths(toDay(states.now), -YEAR));
  const target = { kind: 'ACCESS_REVIEW', id: open?.id ?? '' } as const;

  // Every check asks for itself, so both miss the first review.
  if (all.length === 0) return ['register.access-review-current', 'register.access-review-on-time'].map((check) => itemOf(check, target, ''));

  return [
    ...(isCurrent ? [] : [itemOf('register.access-review-current', target, target.id)]),
    ...(open?.state === 'OVERDUE' ? [itemOf('register.access-review-on-time', target, target.id)] : []),
    ...all.flatMap(({ id }) =>
      views
        .removals(id)
        .filter(({ state }) => state === 'LATE')
        .map(({ account, person }) => itemOf('register.access-removed', { kind: 'ACCESS_REVIEW', id }, person?.name ?? account.login, null, account.place))
    )
  ];
}

const FAILURES: Readonly<Record<string, (states: States) => Failures>> = {
  'continuity.targets': (states) => recovery(states, 'NOT_ANSWERED', 'OUTDATED'),
  'continuity.restore': (states) => recovery(states, 'NOT_TESTED', 'TOO_SLOW', 'LOSS_TOO_LARGE'),
  'continuity.dependencies': (states) => recovery(states, 'NEED_TOO_SLOW'),
  'incidents.assessed': (states) => incidents(states, 'register.reports-assessed', () => false),
  'incidents.notified': (states) => incidents(states, 'register.incidents-notified', ({ overdue }) => overdue),
  'incidents.closed': (states) => incidents(states, 'register.incidents-closed', () => false),
  'incidents.corrected': (states) => incidents(states, 'register.incidents-corrected', () => false),
  'incidents.confirmed': confirmed,
  'access.review': reviews
};

/**
 * What fails about incidents, recovery and access reviews. Null means that there is nothing to check, and undefined that
 * the control is about something else.
 */
export function failuresOf(states: States, controlId: string): Failures | undefined {
  return FAILURES[controlId]?.(states);
}
