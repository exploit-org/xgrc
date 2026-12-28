export type FieldChange<T> = { readonly field: keyof T; readonly before: unknown; readonly after: unknown };

export function isSame(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function changedFields<T extends object>(before: T, after: T): readonly FieldChange<T>[] {
  return (Object.keys(after) as (keyof T)[])
    .filter((field) => !isSame(before[field], after[field]))
    .map((field) => ({ field, before: before[field], after: after[field] }));
}

/** Two people changed the same record. A field that I did not touch takes the value of the other person. */
export function mergeChanges<T extends object>(base: T, mine: T, theirs: T): T {
  const own = changedFields(base, mine).map(({ field }) => [field, mine[field]] as const);

  return { ...theirs, ...Object.fromEntries(own) };
}

/** True when both people changed the same field in different ways. */
export function overlaps<T extends object>(base: T, mine: T, theirs: T): boolean {
  return changedFields(base, theirs).some(({ field }) => !isSame(base[field], mine[field]) && !isSame(mine[field], theirs[field]));
}
