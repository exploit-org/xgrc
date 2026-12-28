import { MAX_NAME_LENGTH, MAX_TEXT_LENGTH } from '../constant/register.ts';
import { type Dictionary } from '../text/text.ts';
import { addYear } from './calendar.ts';

type Words = Dictionary['problem'];

/** Checks of single values. Each returns what is wrong in words, or nothing. */
export function checks(words: Words, today: string) {
  const within = (value: string, limit: number) => {
    if (value.trim() === '') return words.required;

    return value.trim().length > limit ? words.tooLong(limit) : undefined;
  };

  return {
    name: (value: string) => within(value, MAX_NAME_LENGTH),
    text: (value: string) => within(value, MAX_TEXT_LENGTH),
    chosen: (value: unknown) => (value === null || value === '' ? words.choose : undefined),
    /** Reviews and decisions: after today and at most one year later. */
    futureDay(value: string) {
      if (value === '' || value <= today) return words.dateFuture;

      return value > addYear(today) ? words.dateYear : undefined;
    },
    pastDay: (value: string) => (value === '' || value > today ? words.datePast : undefined),
    positive: (value: string) => (Number(value) > 0 ? undefined : words.number)
  };
}

/** Keeps only the fields that have a problem. */
export function problemsOf<K extends string>(found: Readonly<Record<K, string | undefined>>): Partial<Record<K, string>> {
  return Object.fromEntries(Object.entries(found).filter(([, problem]) => problem !== undefined)) as Partial<Record<K, string>>;
}
