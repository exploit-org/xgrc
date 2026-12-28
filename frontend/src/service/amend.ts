import { REASON_REQUIRED, REVISION_OUTDATED } from '../constant/register.ts';
import { RequestFailure } from '../model/failure.ts';
import { isSame } from '../util/merge.ts';
import type { Schema } from '../util/schema.ts';
import { api, cache, record } from './application.ts';

type Revised = { readonly revision: number };
type Amendment<D, C extends Revised> = {
  readonly path: string;
  readonly schema: Schema<D>;
  /** What the page shows now, as the server wants to receive it. */
  readonly current: C;
  readonly change: Partial<C>;
  toChange(detail: D): C;
};

/**
 * Changes single values of a record. When somebody else changed other values in the meantime, both changes stay. When
 * it was the same value, nothing is saved and the page shows theirs.
 */
export async function amend<D, C extends Revised>({ path, schema, current, change, toChange }: Amendment<D, C>): Promise<D | null> {
  try {
    return await record('PUT', path, schema, { ...current, ...change });
  } catch (cause) {
    if (!isOutdated(cause)) throw cause;

    const latest = toChange(await api.read(path, schema));
    const touched = (Object.keys(change) as (keyof C)[]).some((field) => !isSame(latest[field], current[field]));

    if (touched) {
      cache.changed();

      throw cause;
    }

    return record('PUT', path, schema, { ...latest, ...change });
  }
}

export function isOutdated(cause: unknown): boolean {
  return cause instanceof RequestFailure && cause.code === REVISION_OUTDATED;
}

export function isReasonRequired(cause: unknown): boolean {
  return cause instanceof RequestFailure && cause.code === REASON_REQUIRED;
}
