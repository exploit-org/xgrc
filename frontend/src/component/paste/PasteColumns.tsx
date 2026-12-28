import { text } from '../../text/text.ts';
import { FIELDS, KEY_OF, type ColumnOf, type PasteKind, type Values } from '../../util/paste.ts';
import { DayField, SelectField, TextField } from '../form/Fields.tsx';

const SAMPLE_LENGTH = 24;

type PasteColumnsProps = {
  readonly kind: PasteKind;
  readonly first: readonly string[];
  readonly columns: ColumnOf;
  readonly forAll: Values;
  onColumns(columns: ColumnOf): void;
  onForAll(values: Values): void;
};

/** Each field takes a column, or one value for all rows. */
export function PasteColumns({ kind, first, columns, forAll, onColumns, onForAll }: PasteColumnsProps) {
  const words = text.paste;
  const options = first.map((sample, index) => [String(index), words.column(index + 1, sample.slice(0, SAMPLE_LENGTH))] as const);

  return (
    <div class="field-grid">
      {FIELDS[kind].map((field) => {
        const title = words.fields[field];
        const column = columns[field];
        const shared = { label: words.forAll(title), value: forAll[field], onChange: (value: string) => onForAll({ ...forAll, [field]: value }) };

        return (
          <div key={field} class="fields">
            <SelectField label={title} value={column === null ? '' : String(column)} empty={field === KEY_OF[kind] ? text.common.choose : words.noColumn} options={options} onChange={(chosen) => onColumns({ ...columns, [field]: chosen === '' ? null : Number(chosen) })} />
            {column === null && field !== KEY_OF[kind] && (field === 'issuedOn' ? <DayField {...shared} /> : <TextField {...shared} />)}
          </div>
        );
      })}
    </div>
  );
}
