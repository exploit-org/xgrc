import { MAX_NAME_LENGTH } from '../constant/register.ts';
import type { Dictionary } from '../text/text.ts';

export const PASTE_KINDS = ['computer', 'vendor'] as const;
export type PasteKind = (typeof PASTE_KINDS)[number];
type Words = Dictionary['paste'];
export type PasteField = keyof Words['fields'];
/** The column of a field by its number, or null when one value applies to all rows. */
export type ColumnOf = Readonly<Record<PasteField, number | null>>;
export type Values = Readonly<Record<PasteField, string>>;
export type PasteRow = { readonly values: Values; readonly problems: readonly string[] };

export const FIELDS: Readonly<Record<PasteKind, readonly PasteField[]>> = { computer: ['model', 'serial', 'holder', 'issuedOn'], vendor: ['name', 'purpose', 'owner'] };
/** What tells two rows apart. It never gets one value for all of them. */
export const KEY_OF = { computer: 'serial', vendor: 'name' } as const satisfies Readonly<Record<PasteKind, PasteField>>;
export const NO_VALUES: Values = { serial: '', model: '', holder: '', issuedOn: '', name: '', purpose: '', owner: '' };

const HEADERS: Readonly<Record<PasteField, RegExp>> = {
  serial: /serial|s\/?n|asset tag|серийн|номер/i,
  model: /model|device|laptop|computer|модель|устройство|ноутбук|компьютер/i,
  holder: /holder|user|employee|assigned|owner|who|кто|кого|сотрудник|владелец/i,
  issuedOn: /date|given|issued|since|дата|когда|выда/i,
  name: /^(?:name|vendor|supplier|service name|название|имя|поставщик)$/i,
  purpose: /purpose|what|service|description|used for|для чего|назначение|описание|услуга/i,
  owner: /owner|responsible|who|кто|владелец|ответственн|отвечает/i
};
const ISO_DAY = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const DOTTED_DAY = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;

/** Without names the columns are taken in the order of the fields. */
export function guessColumns(header: readonly string[] | null, kind: PasteKind, width: number): ColumnOf {
  const used = new Set<number>();
  const found = FIELDS[kind].map((field, position) => {
    const index = header ? header.findIndex((title, column) => !used.has(column) && HEADERS[field].test(title.trim())) : position < width ? position : -1;

    if (index >= 0) used.add(index);

    return [field, index >= 0 ? index : null] as const;
  });

  return { serial: null, model: null, holder: null, issuedOn: null, name: null, purpose: null, owner: null, ...Object.fromEntries(found) };
}

/** Two known names in one row are no accident. */
export function looksLikeHeader(row: readonly string[] | undefined, kind: PasteKind): boolean {
  return (row?.filter((title) => FIELDS[kind].some((field) => HEADERS[field].test(title.trim()))).length ?? 0) >= 2;
}

/** A day with slashes means another day in another country, so it is not guessed. */
export function readDay(value: string): string | null {
  const iso = ISO_DAY.exec(value);
  const dotted = DOTTED_DAY.exec(value);
  const [year, month, day] = iso ? iso.slice(1) : dotted ? dotted.slice(1).toReversed() : [];

  if (!year || !month || !day) return null;

  const text = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const moment = new Date(`${text}T00:00:00Z`);

  return !Number.isNaN(moment.getTime()) && moment.toISOString().startsWith(text) ? text : null;
}

type ReadOptions = { readonly kind: PasteKind; readonly columns: ColumnOf; readonly forAll: Values; readonly known: readonly string[]; /** Whether a name or an address belongs to somebody in the list of people. */ isPerson(name: string): boolean; readonly words: Words };

export function readRows(rows: readonly (readonly string[])[], { kind, columns, forAll, known, isPerson, words }: ReadOptions): readonly PasteRow[] {
  const existing = new Set(known.map(normal));
  const seen = new Set<string>();

  return rows.map((row) => {
    const valueOf = (field: PasteField) => (columns[field] === null ? forAll[field] : (row[columns[field]] ?? '')).trim();
    const values = { ...NO_VALUES, ...Object.fromEntries(FIELDS[kind].map((field) => [field, valueOf(field)])) } as Values;
    const key = normal(values[KEY_OF[kind]]);
    const repeated = existing.has(key) ? words.problems.known : seen.has(key) ? words.problems.twice : null;

    seen.add(key);

    return { values, problems: [...FIELDS[kind].flatMap((field) => problemOf(field, values, isPerson, words) ?? []), ...(key && repeated ? [repeated] : [])] };
  });
}

function problemOf(field: PasteField, values: Values, isPerson: ReadOptions['isPerson'], words: Words): string | null {
  const value = values[field];

  // Without a holder the laptop is in the cupboard, and then no day matters.
  if (values.holder === '' && (field === 'holder' || field === 'issuedOn')) return null;
  if (value === '') return words.problems.missing(words.fields[field]);
  if (field === 'holder') return isPerson(value) ? null : words.problems.nobody(value);
  if (field === 'issuedOn') return readDay(value) ? null : words.problems.day(value);

  return value.length > MAX_NAME_LENGTH ? words.problems.tooLong(words.fields[field]) : null;
}

function normal(key: string): string {
  return key.trim().toLowerCase();
}
