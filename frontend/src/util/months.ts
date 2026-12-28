import { text } from '../text/text.ts';

const MONTHS_OF_YEAR = 12;

/** How long something is kept, in years when it fits. */
export function formatMonths(months: number | null): string {
  const words = text.rules;

  if (months === null) return words.forGood;

  return months >= MONTHS_OF_YEAR && months % MONTHS_OF_YEAR === 0 ? words.years(months / MONTHS_OF_YEAR) : words.months(months);
}
