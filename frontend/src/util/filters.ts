import type { Filters } from '../model/route.ts';

export type Choice = { readonly id: string; readonly name: string };
/** One question about a list. Several answers never apply at once, so a person always knows what they see. */
export type Filter<T> = {
  readonly id: string;
  readonly name: string;
  readonly choices: readonly Choice[];
  matches(item: T, choice: string): boolean;
};

/** A search and filters help only when a person cannot see everything at once. */
export const FEW = 10;

const simple = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Every written word has to be somewhere. Accents rarely get typed. */
export function hasWords(parts: readonly (string | null | undefined)[], query: string): boolean {
  const all = simple(parts.filter(Boolean).join(' '));

  return simple(query)
    .split(/\s+/)
    .every((word) => all.includes(word));
}

export function applyFilters<T>(items: readonly T[], filters: readonly Filter<T>[], chosen: Filters): readonly T[] {
  const active = filters.filter(({ id }) => chosen[id]);

  return items.filter((item) => active.every((filter) => filter.matches(item, chosen[filter.id]!)));
}

/** Owners and other people of a list, each once and in order. */
export function choicesOf<T>(items: readonly T[], choiceOf: (item: T) => Choice | null): readonly Choice[] {
  const found = new Map(items.map(choiceOf).filter((choice) => choice !== null).map((choice) => [choice.id, choice]));

  return [...found.values()].toSorted((a, b) => a.name.localeCompare(b.name));
}

/** Something to pick by its name. The detail tells two of the same name apart, and is searched too. */
export type PickItem = Choice & { readonly detail?: string | null };

/** Whose name has a word that begins like this stands before one that only has it somewhere. */
export function findItems<T extends PickItem>(items: readonly T[], query: string): readonly T[] {
  const [first = ''] = simple(query).split(/\s+/);
  const begins = ({ name }: T) => simple(name).split(/\s+/).some((word) => word.startsWith(first));

  return items.filter(({ name, detail }) => hasWords([name, detail], query)).toSorted((a, b) => Number(begins(b)) - Number(begins(a)) || a.name.localeCompare(b.name));
}
