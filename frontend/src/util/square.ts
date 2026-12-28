import type { ControlCounts, ProofStatus } from '../model/api.gen.ts';

/** Green works, red needs a fix, amber has an old answer, grey is not seen, and an outline has nothing to check. */
export type SquareColor = 'ok' | 'bad' | 'wait' | 'none' | 'empty';

export const COLOR_OF: Readonly<Record<ProofStatus, SquareColor>> = {
  PROVEN: 'ok',
  BROKEN: 'bad',
  STALE: 'wait',
  UNKNOWN: 'none',
  NOTHING_TO_CHECK: 'empty',
  NOT_APPLICABLE: 'empty'
};

const WORST_FIRST: readonly ProofStatus[] = ['BROKEN', 'STALE', 'UNKNOWN', 'PROVEN', 'NOTHING_TO_CHECK', 'NOT_APPLICABLE'];

export function byUrgency(a: { readonly status: ProofStatus }, b: { readonly status: ProofStatus }): number {
  return WORST_FIRST.indexOf(a.status) - WORST_FIRST.indexOf(b.status);
}

/** One square for each control of a count, the ones to fix first. */
export function squaresOf({ works, fails, stale, unknown, nothing }: ControlCounts): readonly SquareColor[] {
  const repeat = (color: SquareColor, count: number) => Array.from({ length: count }, () => color);

  return [...repeat('bad', fails), ...repeat('wait', stale), ...repeat('none', unknown), ...repeat('ok', works), ...repeat('empty', nothing)];
}

/** Controls that say something. What has nothing to check is never counted as a success. */
export function countAll({ works, fails, stale, unknown }: ControlCounts): number {
  return works + fails + stale + unknown;
}
