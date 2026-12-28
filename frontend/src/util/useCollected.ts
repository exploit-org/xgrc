import { useState } from 'preact/hooks';
import { isSame } from './merge.ts';

export type Collected<T extends object> = {
  /** What it would be: the value from the server with everything that the person has changed so far. */
  readonly value: T;
  readonly change: Partial<T>;
  readonly changed: boolean;
  set(part: Partial<T>): void;
  reset(): void;
};

/**
 * Keeps several changes until the person sends them together. A second person answers them as one, and a later proposal
 * about the same thing would replace an earlier one.
 */
export function useCollected<T extends object>(base: T): Collected<T> {
  const [draft, setDraft] = useState<Partial<T>>({});
  const change = Object.fromEntries(Object.entries(draft).filter(([field, value]) => !isSame(value, base[field as keyof T]))) as Partial<T>;

  return {
    value: { ...base, ...change },
    change,
    changed: Object.keys(change).length > 0,
    set: (part) => setDraft((current) => ({ ...current, ...part })),
    reset: () => setDraft({})
  };
}
