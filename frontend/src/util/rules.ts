import type { RulesChange, RulesField } from '../model/api.gen.ts';
import { text } from '../text/text.ts';
import { formatSpan } from './span.ts';

type FieldName = RulesField['field'];

/** Of something new, the title is already in the heading. */
const IN_HEADING: readonly FieldName[] = ['NAME', 'TITLE'];
const DURATION = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:[\d.]+S)?$/;

export function fieldsOf({ change, fields }: RulesChange): readonly RulesField[] {
  return change === 'CHANGED' ? fields : fields.filter(({ field }) => !IN_HEADING.includes(field));
}

export function nameOfField(field: FieldName): string {
  return text.applications.fields[field];
}

/** Answers that are only a word of the API get the words of the interface. */
export function valueOfField(field: FieldName, value: string | null): string {
  const words = text.applications;

  if (field === 'EXAMPLES') return words.different;
  if (value === null) return words.nothing;

  switch (field) {
    case 'SEVERITY':
      return Object.hasOwn(text.severity, value) ? text.severity[value as keyof typeof text.severity] : value;
    case 'MAX_AGE':
      return formatAge(value);
    case 'WHEN_EMPTY':
      return words.whenEmpty[value] ?? value;
    case 'QUANTIFIER':
      return words.quantifiers[value] ?? value;
    case 'ACCOUNTS':
      return words.yes;
    default:
      return value;
  }
}

/** The server writes days as hours, such as PT48H. */
function formatAge(value: string): string {
  const [, hours = '0', minutes = '0'] = DURATION.exec(value) ?? [];
  const total = Number(hours) * 60 + Number(minutes);

  return total > 0 ? formatSpan(total) : value;
}
