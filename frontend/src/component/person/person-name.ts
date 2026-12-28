import type { PersonSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { formatDay } from '../../util/time.ts';

/** How the interface calls a person. */
export function nameOf({ name, erased }: Pick<PersonSummary, 'name' | 'erased'>): string {
  return erased ? text.people.erased(name) : name;
}

/** One line about a person. */
export function aboutPerson({ active, leftOn, roles, email }: PersonSummary): string {
  const words = text.people;
  const state = active ? roles.map((role) => text.access.short[role]).join(', ') : leftOn ? words.leftOn(formatDay(leftOn)) : words.left;

  return [email, state].filter(Boolean).join(', ');
}
