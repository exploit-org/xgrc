import type { Retention } from '../../model/api.gen.ts';
import { changeRetention } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { formatMonths } from '../../util/months.ts';
import { Fact, Facts } from '../common/Facts.tsx';
import { NumberField, Options } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

const KINDS = ['files', 'incidents', 'leavers'] as const;
type Kind = (typeof KINDS)[number];

const MOST = 120;
/** Nobody needs the name of somebody who left, but an audit looks back over a whole year. */
const LEAST: Readonly<Record<Kind, number>> = { files: 12, incidents: 12, leavers: 0 };
const USUAL = 36;

type RetentionProps = { readonly retention: Retention; readonly mayChange: boolean };

/** How long content stays after nobody works with it any more. */
export function RetentionFacts({ retention, mayChange }: RetentionProps) {
  return (
    <Facts>
      {KINDS.map((kind) => (
        <Fact key={kind} name={text.rules.kinds[kind]} edit={mayChange && ((close) => <MonthsForm retention={retention} kind={kind} onClose={close} />)}>
          {formatMonths(retention[kind])}
        </Fact>
      ))}
    </Facts>
  );
}

type MonthsFormProps = { readonly retention: Retention; readonly kind: Kind; onClose(): void };

function MonthsForm({ retention, kind, onClose }: MonthsFormProps) {
  const words = text.rules;
  const saved = retention[kind];
  const range = words.range(LEAST[kind], MOST);
  const toMonths = ({ forGood, months }: { readonly forGood: boolean; readonly months: string }) => (forGood ? null : Number(months));
  const isShorter = (months: number | null) => months !== null && (saved === null || months < saved);
  const isPossible = (months: number | null) => months === null || (Number.isInteger(months) && months >= LEAST[kind] && months <= MOST);

  return (
    <InlineForm
      initial={{ forGood: saved === null, months: String(saved ?? USUAL) }}
      check={(value) => (value.months.trim() !== '' && isPossible(toMonths(value)) ? undefined : range)}
      needsReason={(value) => isShorter(toMonths(value))}
      onSave={(value, reason) => changeRetention(retention, { [kind]: toMonths(value), reason })}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <Options
            label={words.kinds[kind]}
            value={value.forGood ? 'forGood' : 'months'}
            options={[
              ['months', words.at],
              ['forGood', words.forGood]
            ]}
            onChange={(next) => set({ ...value, forGood: next === 'forGood' })}
          />
          {!value.forGood && <NumberField label={words.at} hint={range} value={value.months} problem={problem} onChange={(months) => set({ ...value, months })} />}
        </>
      )}
    </InlineForm>
  );
}
