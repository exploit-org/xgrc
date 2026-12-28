import { text, type Dictionary } from '../../text/text.ts';
import { formatLocal } from '../../util/moment.ts';
import { formatMonths } from '../../util/months.ts';
import { formatSpan } from '../../util/span.ts';
import { formatDay } from '../../util/time.ts';
import { useLevelName } from './Names.tsx';

/** A time of an incident. Everything else on the way to an audit needs only its day. */
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const SPANS = ['mtdMinutes', 'rtoMinutes', 'rpoMinutes'];
const PERIODS = ['files', 'incidents', 'leavers'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const IMPORTANCES = ['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL'] as const;

export type FieldWords = { nameOf(field: string): string; valueOf(field: string, value: string | null): string | null };

/** The server sends names and texts. Answers that are only a word of the API get the words of the interface. */
export function useFieldWords(): FieldWords {
  const levelName = useLevelName();

  return {
    nameOf: (field) => text.assets.fields[field] ?? text.approvals.fields[field] ?? field,
    valueOf(field, value) {
      if (value === null) return null;
      if (DAY.test(value)) return formatDay(value);
      if (MOMENT.test(value)) return formatLocal(value);
      if (SPANS.includes(field)) return formatSpan(Number(value));
      if (PERIODS.includes(field)) return formatMonths(Number(value));
      if (field === 'intervalMonths') return text.work.every(Number(value));

      const level = IMPORTANCES.find((item) => field === 'importance' && item === value);

      return (level && levelName(level)) || (namesOf(field, text)[value] ?? value);
    }
  };
}

function namesOf(field: string, text: Dictionary): Readonly<Record<string, string>> {
  const answers = { true: text.common.yes, false: text.common.no };

  switch (field) {
    case 'treatment':
      return text.risks.treatments;
    case 'personalData':
      return text.incident.personal;
    case 'kind':
      return text.approvals.decisions;
    default:
      return answers;
  }
}
