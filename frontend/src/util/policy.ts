import type { PolicyDetail, PolicyDraftInput, PolicySummary, PolicyTemplate } from '../model/api.gen.ts';
import { addYear, toDay } from './calendar.ts';
import type { SquareColor } from './square.ts';

export type PolicyState = 'blanks' | 'approved' | 'waiting' | 'late' | 'draft' | 'scheduled' | 'questions' | 'inEffect' | 'retired';

export const POLICY_COLORS: Readonly<Record<PolicyState, SquareColor>> = { blanks: 'wait', approved: 'wait', waiting: 'wait', late: 'bad', draft: 'none', scheduled: 'none', questions: 'none', inEffect: 'ok', retired: 'empty' };

/** Somebody has to do something about these. */
export const NEEDS_ACTION: readonly PolicyState[] = ['late', 'questions', 'draft'];

/** A document with open questions is never green, because it proves nothing yet. */
export function stateOf({ state, draftState, openQuestions, blanks }: Pick<PolicySummary, 'state' | 'draftState' | 'openQuestions' | 'blanks'>): PolicyState {
  if (state === 'RETIRED') return 'retired';
  if (draftState === 'APPROVED') return 'approved';
  if (blanks > 0) return 'blanks';
  if (draftState === 'WAITING_FOR_APPROVAL') return 'waiting';
  if (state === 'REVIEW_OVERDUE') return 'late';
  if (state === 'DRAFT') return 'draft';
  if (openQuestions > 0) return 'questions';

  return state === 'SCHEDULED' ? 'scheduled' : 'inEffect';
}

/** A template is missing while no policy has any of its topics. */
export function missingTemplates(templates: readonly PolicyTemplate[], policies: readonly PolicySummary[]): readonly PolicyTemplate[] {
  const written = new Set(policies.filter(({ state }) => state !== 'RETIRED').flatMap(({ topics }) => topics));

  return templates.filter(({ text }) => !text.topics.some((topic) => written.has(topic))).toSorted((a, b) => Number(b.first) - Number(a.first));
}

/** Continues the draft, or starts the next version from the text in effect. */
export function draftOf({ draft, versions }: PolicyDetail, now: number): PolicyDraftInput | null {
  const today = toDay(now);
  const source = draft ?? versions[0];

  if (!source) return null;

  const { text, owner } = source;

  return {
    revision: draft?.revision ?? 0,
    text,
    owner: owner && { personId: owner.personId, name: owner.name },
    changeSummary: draft?.changeSummary ?? '',
    effectiveFrom: draft && draft.effectiveFrom > today ? draft.effectiveFrom : today,
    reviewBy: draft && draft.reviewBy > today ? draft.reviewBy : addYear(today)
  };
}
