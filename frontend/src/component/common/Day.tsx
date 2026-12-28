import { formatDay, formatMoment } from '../../util/time.ts';

export function Day({ value }: { readonly value: string }) {
  return <time dateTime={value}>{formatDay(value)}</time>;
}

export function Moment({ value }: { readonly value: string }) {
  return <time dateTime={value}>{formatMoment(value)}</time>;
}
