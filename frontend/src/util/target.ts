import type { Target, WorkItem } from '../model/api.gen.ts';
import { filtersOfPart } from './review.ts';
import { pathOf } from './route.ts';

type TargetKind = Target['kind'];

const RULES = pathOf('incidents', { tab: 'rules' });

/** The page of one thing that the server names. A text or a file is only a part of other pages. */
const PAGES: Readonly<Record<TargetKind, (id: string) => string | undefined>> = {
  AREA: (id) => pathOf('people', { tab: 'owners', rule: id }),
  START: () => pathOf('home'),
  POLICY_BLANKS: (id) => pathOf('policies', { tab: 'blanks', rule: id }),
  POLICY_APPROVALS: () => pathOf('policies', { tab: 'approve' }),
  PROPOSALS: (id) => pathOf('approvals', { filters: { proposal: id } }),
  ASSET: (id) => pathOf('assets', { id }),
  SYSTEM: (id) => pathOf('systems', { id }),
  VENDOR: (id) => pathOf('vendors', { id }),
  RISK: (id) => pathOf('risks', { id }),
  POLICY: (id) => pathOf('policies', { id }),
  TASK: (id) => pathOf('tasks', { id }),
  SOURCE: () => pathOf('sources'),
  APPLICATION: (id) => pathOf('applications', { id }),
  CONTROL: (id) => pathOf('controls', { id }),
  REQUIREMENT: pathOfRequirement,
  FINDING: (id) => pathOf('findings', { id }),
  COMPUTER: () => pathOf('assets', { tab: 'computers' }),
  METHOD: () => pathOf('method'),
  APPLICABILITY: (id) => pathOf('frameworks', { id, tab: 'applicability' }),
  SCOPE: (id) => pathOf('frameworks', { id, tab: 'scope' }),
  FRAMEWORK: (id) => pathOf('frameworks', { id }),
  DATA: (id) => pathOf('data', { id }),
  PERSON: (id) => pathOf('people', { id }),
  ACCOUNTS: () => pathOf('people', { tab: 'accounts' }),
  INCIDENT: (id) => pathOf('incidents', { id }),
  INCIDENT_RULES: () => RULES,
  RETENTION: () => RULES,
  HOLD: () => RULES,
  ACCESS_REVIEW: (id) => pathOf('reviews', { id }),
  EVIDENCE: () => undefined
};

/** Where a whole list is, for kinds whose list has another address than their pages. */
const LISTS: Partial<Readonly<Record<TargetKind, string>>> = {
  APPLICATION: pathOf('sources'),
  SYSTEM: pathOf('assets'),
  VENDOR: pathOf('assets', { tab: 'vendors' }),
  DATA: pathOf('assets', { tab: 'data' }),
  TASK: pathOf('controls', { tab: 'tasks' }),
  FINDING: pathOf('controls'),
  APPLICABILITY: pathOf('frameworks'),
  SCOPE: pathOf('frameworks'),
  ACCESS_REVIEW: pathOf('people', { tab: 'reviews' })
};

/** Where a person does it. Everybody reads the policies in the handbook, and several new assets are sorted together. */
export function pathOfItem({ kind, place, action: { target } }: Pick<WorkItem, 'kind' | 'action' | 'place'>): string | undefined {
  if (kind === 'POLICY_CONFIRMATION') return pathOf('handbook', { id: target.id });
  if (kind === 'ASSETS' && target.id === '') return pathOf('assets', { tab: 'unsorted' });
  if (place) return pathOf('reviews', { id: target.id, filters: filtersOfPart(place) });

  return pathOfTarget(target);
}

/** The page of anything that the server names. Without an ID it is the whole list. */
export function pathOfTarget({ kind, id }: Target): string | undefined {
  return (id === '' ? LISTS[kind] : undefined) ?? PAGES[kind](id);
}

/** The ID of a requirement in a list of things to do starts with its standard. */
function pathOfRequirement(id: string): string {
  const [frameworkId = '', ...requirement] = id.split('/');

  return requirement.length > 0 ? pathOf('requirements', { id: frameworkId, part: requirement.join('/') }) : pathOf('frameworks');
}
