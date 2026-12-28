import type { DataSummary, MethodChange, Method } from '../model/api.gen.ts';

export type ClassDraft = MethodChange['classes'][number];
export type DataClasses = Method['classes'];
export type Classes = Pick<MethodChange, 'classes' | 'replacedClasses'>;

export const FEWEST_CLASSES = 2;
export const MOST_CLASSES = 6;

const IMPORTANCE = ['BASIC', 'IMPORTANT', 'CRITICAL'] as const;

export function moveClass({ classes, ...rest }: Classes, from: number, to: number): Classes {
  const next = [...classes];
  const [moved] = next.splice(from, 1);

  if (moved) next.splice(to, 0, moved);

  return { ...rest, classes: next };
}

export function changeClass(value: Classes, position: number, change: Partial<ClassDraft>): Classes {
  return { ...value, classes: value.classes.map((item, index) => (index === position ? { ...item, ...change } : item)) };
}

/** A new one asks for the most, so that nothing is protected less by accident. */
export function addClass(value: Classes): Classes {
  return { ...value, classes: [...value.classes, { id: null, name: '', importance: 'CRITICAL' }] };
}

/** What had the removed class moves to another one, and so does everything that was moved into it before. */
export function removeClass({ classes, replacedClasses }: Classes, position: number, by: string | null): Classes {
  const removed = classes[position]?.id ?? null;
  const next = classes.filter((_, index) => index !== position);

  if (removed === null) return { classes: next, replacedClasses };
  if (by === null) return { classes: next, replacedClasses: replacedClasses.filter((item) => item.by !== removed) };

  return { classes: next, replacedClasses: [...replacedClasses.map((item) => (item.by === removed ? { ...item, by } : item)), { id: removed, by }] };
}

/** Classes that ask for less than before: their importance is lower, or their data moves to a less sensitive one. */
export function weakenedClasses(before: DataClasses, { classes, replacedClasses }: Classes): DataClasses {
  const rankOf = (id: string) => IMPORTANCE.indexOf(classes.find((item) => item.id === (replacedClasses.find((replaced) => replaced.id === id)?.by ?? id))?.importance ?? 'CRITICAL');

  return before.filter(({ id, importance }) => rankOf(id) < IMPORTANCE.indexOf(importance));
}

/** Whether a kind of data would get a class that stands before its present one. */
export function isLowerClass(classes: DataClasses, from: string, to: string): boolean {
  const position = (id: string) => classes.findIndex((item) => item.id === id);

  return position(to) < position(from);
}

/** Names of what has the data, the first few and then a number. */
export function placesOf({ systems, vendors }: Pick<DataSummary, 'systems' | 'vendors'>, most: number, more: (count: number) => string): readonly string[] {
  const names = [...systems, ...vendors].map(({ name }) => name);

  return names.length <= most ? names : [...names.slice(0, most), more(names.length - most)];
}
