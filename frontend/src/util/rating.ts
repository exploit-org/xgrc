import type { Change, Method, RiskChange, RiskLevel, RiskProtection } from '../model/api.gen.ts';

export type Rating = { readonly likelihood: number | null; readonly impact: number | null };
type Table = Pick<Method, 'matrix' | 'acceptable'>;

/** The position of a level in the names of the method. Null while a question is open. */
export function rankOf({ matrix }: Pick<Method, 'matrix'>, { likelihood, impact }: Rating): number | null {
  if (likelihood === null || impact === null) return null;

  return matrix[likelihood]?.[impact] ?? null;
}

export function isRated(rating: Rating): rating is RiskLevel {
  return rating.likelihood !== null && rating.impact !== null;
}

export function isAboveLimit(method: Table, rating: Rating): boolean {
  return (rankOf(method, rating) ?? 0) > method.acceptable;
}

/** Whether somebody expects a higher risk after the repair than before it. */
export function isHigher(method: Table, after: Rating, before: Rating): boolean {
  return (rankOf(method, after) ?? 0) > (rankOf(method, before) ?? 0);
}

/** Without a main protection a risk stays as high as it is, whatever is written about it. */
export function isOnlyPromised(protections: readonly RiskProtection[]): boolean {
  return !protections.some(({ key }) => key);
}

/** Who gave the present rating: the last one who changed it, or whoever wrote the risk down. The newest change is first. */
export function raterOf(history: readonly Change[]): string | null {
  const step = history.find(({ changes }) => changes.some(({ field }) => field === 'level')) ?? history.at(-1);

  return step?.by ?? null;
}

type Decided = Pick<RiskChange, 'residual' | 'treatment' | 'acceptance'>;

/**
 * What else changes with a new rating. A risk that the company lives with stays the same after the decision. When it
 * is above the limit now and nobody has accepted that, the old decision is over.
 */
export function withLevel({ residual, treatment, acceptance }: Decided, level: RiskLevel, method: Table): Pick<RiskChange, 'level'> & Decided {
  const above = isAboveLimit(method, level);

  if (treatment !== 'ACCEPT') return { level, treatment, acceptance: null, residual: isHigher(method, residual, level) ? level : residual };
  if (above && acceptance === null) return { level, treatment: 'MITIGATE', acceptance: null, residual: level };

  return { level, treatment, residual: level, acceptance: above ? acceptance : null };
}

/** An answer keeps its meaning while the choices and the table are the same. Names of levels and people don't matter. */
export function ratesLike(one: Method, other: Method): boolean {
  const meaning = ({ likelihoods, impacts, levels, matrix }: Method) => JSON.stringify([likelihoods, impacts, levels.length, matrix]);

  return meaning(one) === meaning(other);
}
