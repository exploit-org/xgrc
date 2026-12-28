import type { Task, TaskTemplate } from '../model/api.gen.ts';

export type Session = {
  readonly id: string;
  readonly tasks: readonly Task[];
  /** Templates of the meeting that nobody has planned. */
  readonly missing: readonly TaskTemplate[];
};

/** Meetings of the catalog with what is already planned. */
export function sessionsOf(templates: readonly TaskTemplate[], tasks: readonly Task[]): readonly Session[] {
  const open = tasks.filter(({ closed }) => !closed);

  return [...Map.groupBy(templates, ({ session }) => session)].map(([id, own]) => ({
    id,
    tasks: open.filter(({ session }) => session === id),
    missing: own.filter(({ topic }) => !open.some((task) => task.topic === topic))
  }));
}

export function firstDay(tasks: readonly Task[]): string | null {
  return tasks.map(({ dueBy }) => dueBy).sort()[0] ?? null;
}

const WORST_FIRST: readonly Task['state'][] = ['OVERDUE', 'DUE_SOON', 'PLANNED', 'DONE', 'CLOSED'];

export function worstState(tasks: readonly Task[]): Task['state'] | null {
  return WORST_FIRST.find((state) => tasks.some((task) => task.state === state)) ?? null;
}
