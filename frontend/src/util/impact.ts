import type { SystemImpact, OutageAnswer, SystemSummary } from '../model/api.gen.ts';
import { MINUTES } from './span.ts';

export const HARM_AFTER = [MINUTES.hour, 4 * MINUTES.hour, MINUTES.day, 3 * MINUTES.day, MINUTES.week, MINUTES.month] as const;
const BACK_WITHIN = [15, ...HARM_AFTER] as const;
export const LOSS = [15, MINUTES.hour, MINUTES.day, MINUTES.week] as const;

/** The answers so far. Null is a question that nobody has answered yet. */
export type ImpactDraft = {
  readonly noticedBy: OutageAnswer['noticedBy'] | null;
  readonly reason: OutageAnswer['reason'];
  readonly mtdMinutes: number | null;
  readonly rtoMinutes: number | null;
  readonly rpoMinutes: number | null;
  readonly rebuildable: boolean;
};
export type ImpactQuestion = 'noticedBy' | 'mtdMinutes' | 'rtoMinutes' | 'rpoMinutes';

export const NO_ANSWERS: ImpactDraft = { noticedBy: null, reason: null, mtdMinutes: null, rtoMinutes: null, rpoMinutes: null, rebuildable: false };

export function toDraft(impact: SystemImpact | null): ImpactDraft {
  if (!impact) return NO_ANSWERS;

  const { noticedBy, reason, mtdMinutes, rtoMinutes, rpoMinutes, rebuildable } = impact;

  return { noticedBy, reason, mtdMinutes, rtoMinutes, rpoMinutes, rebuildable };
}

/** Only what still helps when it hurts. */
export function backChoices(mtdMinutes: number): readonly number[] {
  return BACK_WITHIN.filter((minutes) => minutes <= mtdMinutes);
}

/** One step before the harm, because somebody first has to notice the outage. */
function suggestedBack(mtdMinutes: number): number {
  return BACK_WITHIN.findLast((minutes) => minutes < mtdMinutes) ?? mtdMinutes;
}

/** Another harm brings another suggestion, unless a person has chosen something that still fits. */
export function withHarm(draft: ImpactDraft, mtdMinutes: number | null): ImpactDraft {
  if (mtdMinutes === null) return { ...draft, mtdMinutes };

  const { rtoMinutes, mtdMinutes: before } = draft;
  const isOwn = rtoMinutes !== null && before !== null && rtoMinutes !== suggestedBack(before);
  const fits = rtoMinutes !== null && rtoMinutes <= mtdMinutes;

  return { ...draft, mtdMinutes, rtoMinutes: isOwn && fits ? rtoMinutes : suggestedBack(mtdMinutes) };
}

/** Questions without an answer, or with one that contradicts another one. */
export function openQuestions({ noticedBy, mtdMinutes, rtoMinutes, rpoMinutes, rebuildable }: ImpactDraft): readonly ImpactQuestion[] {
  const isLate = rtoMinutes === null || (mtdMinutes !== null && rtoMinutes > mtdMinutes);
  const open: Readonly<Record<ImpactQuestion, boolean>> = { noticedBy: noticedBy === null, mtdMinutes: mtdMinutes === null || mtdMinutes === 0, rtoMinutes: isLate, rpoMinutes: !rebuildable && rpoMinutes === null };

  return (Object.keys(open) as ImpactQuestion[]).filter((question) => open[question]);
}

/** Nobody has touched a single question, so there is nothing to save. */
export function isUntouched(draft: ImpactDraft): boolean {
  return (Object.keys(NO_ANSWERS) as (keyof ImpactDraft)[]).every((question) => draft[question] === NO_ANSWERS[question]);
}

export function toImpact(draft: ImpactDraft): OutageAnswer | null {
  const { noticedBy, mtdMinutes, rtoMinutes, rpoMinutes, rebuildable, reason } = draft;

  if (openQuestions(draft).length > 0) return null;

  return { noticedBy: noticedBy!, reason, mtdMinutes: mtdMinutes!, rtoMinutes: rtoMinutes!, rpoMinutes: rebuildable ? null : rpoMinutes, rebuildable };
}

type Gap = SystemSummary['recoveryGaps'][number];

export const MISSED: readonly Gap[] = ['TOO_SLOW', 'LOSS_TOO_LARGE', 'NEED_TOO_SLOW'];

/** The gap that a list names. The rest stands on the page of the system. */
export function mainGap({ recoveryGaps }: Pick<SystemSummary, 'recoveryGaps'>): Gap | null {
  return recoveryGaps.find((gap) => MISSED.includes(gap)) ?? recoveryGaps[0] ?? null;
}
