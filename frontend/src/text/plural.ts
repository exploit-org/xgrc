import { LOCALE } from '../constant/locale.ts';

/** Thousands are easier to read with a separator. */
export function formatCount(count: number): string {
  return count.toLocaleString(LOCALE);
}

export function plural(count: number, one: string, many: string): string {
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}
