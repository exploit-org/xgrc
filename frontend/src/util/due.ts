import type { Work, WorkItem } from '../model/api.gen.ts';
import { daysUntil } from './calendar.ts';
import type { SquareColor } from './square.ts';

export type DueState = 'overdue' | 'today' | 'later';

export function dueState(day: string, now: number): DueState {
  const left = daysUntil(day, now);

  return left < 0 ? 'overdue' : left === 0 ? 'today' : 'later';
}

const DECISIONS: readonly WorkItem['kind'][] = ['RISK', 'POLICY_APPROVAL', 'STATEMENT'];

/** What only this person can decide. A risk that is broken has a late plan and waits for work. */
export function decisionsIn({ todo }: Work): readonly WorkItem[] {
  return todo.filter(({ kind, broken }) => DECISIONS.includes(kind) && !broken);
}

/** Red fails now. Everything else only waits for a person, and green is never something to do. */
export function colorOfItem({ broken, waiting }: Pick<WorkItem, 'broken' | 'waiting'>): SquareColor {
  return broken && waiting === null ? 'bad' : 'wait';
}
