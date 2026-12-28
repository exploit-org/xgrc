export type History<T> = {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
  /** Letters typed one after another in one sentence are one step. */
  readonly group: string | null;
  readonly at: number;
};

const MOST_STEPS = 200;
const PAUSE_MS = 1_200;

export function startHistory<T>(present: T): History<T> {
  return { past: [], present, future: [], group: null, at: 0 };
}

/** @param group what is changed, such as one sentence, or null for a step of its own */
export function push<T>(history: History<T>, next: T, group: string | null, now: number): History<T> {
  if (next === history.present) return history;

  const continues = group !== null && group === history.group && now - history.at < PAUSE_MS;
  const past = continues ? history.past : [...history.past, history.present].slice(-MOST_STEPS);

  return { past, present: next, future: [], group, at: now };
}

export function undo<T>(history: History<T>): History<T> {
  const previous = history.past.at(-1);

  if (previous === undefined) return history;

  return { past: history.past.slice(0, -1), present: previous, future: [history.present, ...history.future], group: null, at: 0 };
}

export function redo<T>(history: History<T>): History<T> {
  const [next, ...future] = history.future;

  if (next === undefined) return history;

  return { past: [...history.past, history.present], present: next, future, group: null, at: 0 };
}
