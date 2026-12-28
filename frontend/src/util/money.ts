import { LOCALE } from '../constant/locale.ts';

export type MoneyRange = { readonly low: number; readonly likely: number; readonly high: number };

export function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat(LOCALE, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', notation: 'compact', maximumSignificantDigits: 2 }).format(value);
}

/** Losses differ by factors, so a plain scale would hide everything except the largest number. */
export function positionOn(scaleEnd: number, value: number): number {
  return scaleEnd > 0 ? Math.round(Math.sqrt(value / scaleEnd) * 1_000) / 10 : 0;
}
