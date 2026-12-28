import { useRef, useState } from 'preact/hooks';
import type { Schema } from './schema.ts';
import { useResource } from './useResource.ts';

/** The server sends at most this many at once. */
const MOST = 500;

export type Paged<T> = { readonly data: T | null; /** Null when there is nothing more to ask for. */ readonly more: (() => void) | null; readonly failed: boolean };

/**
 * The beginning of a long list on the server. The next lines come after a click, and until they are here the first ones
 * stay where they are.
 */
export function usePaged<T extends { readonly total: number }>(path: string, query: Readonly<Record<string, string>>, schema: Schema<T>, first: number, next = 100): Paged<T> {
  const key = `${path}?${new URLSearchParams(query)}`;
  const [size, setSize] = useState({ key, limit: first });
  const last = useRef<{ readonly key: string; readonly data: T } | null>(null);
  const limit = size.key === key ? size.limit : first;
  const { data, failure } = useResource(`${path}?${new URLSearchParams({ ...query, limit: String(limit) })}`, schema);

  if (data) last.current = { key, data };

  const shown = data ?? (last.current?.key === key ? last.current.data : null);

  return {
    data: shown,
    more: shown && shown.total > limit && limit < MOST ? () => setSize({ key, limit: Math.min(limit < next ? next : limit + next, MOST) }) : null,
    failed: failure !== null && shown === null
  };
}
