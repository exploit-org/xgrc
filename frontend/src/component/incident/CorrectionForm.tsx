import { API } from '../../constant/api.ts';
import { incidentDetail, type Owner, type OwnerInput } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { toInput } from '../../service/systems.ts';
import { useMyself } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { addMonths, toDay } from '../../util/calendar.ts';
import { itemPath } from '../../util/path.ts';
import { DayField, TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { PersonField } from '../form/PersonField.tsx';

type CorrectionFormProps = {
  readonly incidentId: string;
  readonly label?: string;
  readonly owner?: Owner;
  /** Of the incident. Another page has to read it first. */
  revision(): Promise<number>;
  onSaved?(): Promise<unknown>;
  onClose?(): void;
};

type Input = { readonly title: string; readonly owner: OwnerInput; readonly dueBy: string };

/** One thing that will be different next time. It becomes a task of its owner. */
export function CorrectionForm({ incidentId, label = text.incident.correction, owner, revision, onSaved, onClose }: CorrectionFormProps) {
  const words = text.incident;
  const myself = useMyself();
  const today = toDay(Date.now());
  const initial: Input = { title: '', owner: owner ? toInput(owner) : myself, dueBy: addMonths(today, 1) };
  const check = ({ title, owner: { name }, dueBy }: Input) => {
    if (title.trim() === '' || name.trim() === '') return text.problem.required;

    return dueBy < today ? text.problem.dateTodayOrLater : undefined;
  };

  async function save({ title, ...rest }: Input) {
    await record('POST', itemPath(API.incidents, incidentId, 'corrections'), incidentDetail, { revision: await revision(), tasks: [{ title: title.trim(), ...rest }] });
    await onSaved?.();
  }

  return (
    <InlineForm initial={initial} action={words.addCorrection} check={check} onSave={save} onClose={onClose}>
      {(value, set, problem) => (
        <>
          <TextField label={label} placeholder={words.correctionHint} value={value.title} problem={value.title.trim() === '' ? problem : undefined} onChange={(title) => set({ ...value, title })} />
          <div class="field-grid">
            <PersonField label={words.owner} value={value.owner} problem={value.owner.name.trim() === '' ? problem : undefined} onChange={(next) => set({ ...value, owner: next })} />
            <DayField label={words.dueBy} value={value.dueBy} problem={value.dueBy < today ? problem : undefined} onChange={(dueBy) => set({ ...value, dueBy })} />
          </div>
        </>
      )}
    </InlineForm>
  );
}
