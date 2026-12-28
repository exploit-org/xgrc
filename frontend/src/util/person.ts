import type { PersonSummary } from '../model/api.gen.ts';

const COLORS = 5;

/** Two letters for a picture of a person or a role. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? words.slice(0, 2).map((word) => word.charAt(0)) : [name.trim().slice(0, 2)];

  return letters.join('').toUpperCase();
}

/** The same name has the same color everywhere. */
export function colorOf(name: string): number {
  return [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7) % COLORS;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** An entry that only a directory knows can be a program, so it stands behind everybody else. */
export function certainFirst(people: readonly PersonSummary[]): readonly PersonSummary[] {
  return people.toSorted((a, b) => Number(a.uncertain) - Number(b.uncertain));
}

/** Everybody of the list who has this name or address. */
export function peopleNamed(written: string, people: readonly PersonSummary[]): readonly PersonSummary[] {
  const words = written.trim().toLowerCase();

  return people.filter(({ name, email }) => [name, email].some((value) => value?.toLowerCase() === words));
}

/** The one person who works here and has this name or email. Two people with one name are not guessed. */
export function personNamed(written: string, people: readonly PersonSummary[]): PersonSummary | null {
  const matching = peopleNamed(written, people.filter(({ active }) => active));

  return matching.length === 1 ? matching[0]! : null;
}

/**
 * What to say when more than one person has the written name: choose from the list, or, for somebody who sees no
 * addresses, ask the person who does.
 */
export function namesakeHint(written: string, chosenId: string | null, people: readonly PersonSummary[]): 'two' | 'twoWithoutEmail' | null {
  const namesakes = peopleNamed(written, people);

  if (namesakes.length < 2) return null;
  if (namesakes.every(({ email }) => !email)) return 'twoWithoutEmail';

  return chosenId ? null : 'two';
}

/** The name, and the address when the name alone could mean somebody else. */
export function addressed(name: string, id: string, people: readonly PersonSummary[]): string {
  const namesakes = peopleNamed(name, people);
  const email = namesakes.length > 1 ? namesakes.find((person) => person.id === id)?.email : null;

  return email ? `${name}, ${email}` : name;
}
