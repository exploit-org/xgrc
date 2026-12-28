import type { RestoreInput, RestoreTarget } from '../model/api.gen.ts';

/** What a person has written about one restored system. */
export type RestoreDraft = { readonly systemId: string; readonly recoveryMinutes: number | null; readonly lossMinutes: number | null };

export function toRestores(drafts: readonly RestoreDraft[]): readonly RestoreInput[] | null {
  const complete = drafts.flatMap(({ systemId, recoveryMinutes, lossMinutes }) => (recoveryMinutes === null || lossMinutes === null ? [] : [{ systemId, recoveryMinutes, lossMinutes }]));

  return drafts.length > 0 && complete.length === drafts.length ? complete : null;
}

/** The order in which somebody tests: what was never tested, and then what waits the longest. */
export function byNeed(a: RestoreTarget, b: RestoreTarget): number {
  return (a.testedAt ?? '').localeCompare(b.testedAt ?? '');
}
