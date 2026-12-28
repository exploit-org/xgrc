import type { IncidentRulesChange, SeverityRule } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { isDeadline, startOf, toDeadline, toMinutes, type Deadline, type Unit } from '../../util/duty.ts';
import type { PickItem } from '../../util/filters.ts';
import { NumberField, Options, SelectField, TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { ManyOf } from '../form/ManyOf.tsx';

export type DutyDraft = IncidentRulesChange['duties'][number];

type DutyRuleFormProps = {
  readonly duty: DutyDraft;
  readonly levels: readonly SeverityRule[];
  readonly systems: readonly PickItem[];
  onSave(duty: DutyDraft, reason: string | null): Promise<unknown>;
  /** Null while an incident has decided about it. Such a duty can only be switched off. */
  readonly onRemove: ((reason: string | null) => Promise<unknown>) | null;
  onClose(): void;
};
type Input = { readonly duty: DutyDraft; readonly deadline: Deadline; readonly removed: boolean };

const UNITS: readonly Unit[] = ['hours', 'days', 'soon'];
const STARTS = ['AWARE', 'NOTICED'] as const;

/** One duty: whom, how fast, from which moment, and in which cases. */
export function DutyRuleForm({ duty: saved, levels, systems, onSave, onRemove, onClose }: DutyRuleFormProps) {
  const words = text.rules;
  const unitNames: Readonly<Record<Unit, string>> = { hours: words.hours, days: words.days, soon: words.asSoon };
  const check = ({ duty: { name, whom }, deadline }: Input) => {
    if (name.trim() === '' || whom.trim() === '') return text.problem.required;

    return isDeadline(deadline) ? undefined : text.problem.number;
  };

  function save({ duty, deadline, removed }: Input, reason: string | null) {
    if (removed && onRemove) return onRemove(reason);

    return onSave({ ...duty, name: duty.name.trim(), whom: duty.whom.trim(), note: duty.note?.trim() || null, minutes: toMinutes(deadline) }, reason);
  }

  return (
    <InlineForm<Input> initial={{ duty: saved, deadline: toDeadline(saved.minutes), removed: false }} check={check} needsReason={({ removed }) => removed} onSave={save} onClose={onClose}>
      {({ duty, deadline, removed }, set, problem) => {
        const change = (part: Partial<DutyDraft>) => set({ duty: { ...duty, ...part }, deadline, removed });
        const missing = (value: string) => (value.trim() === '' ? problem : undefined);

        return (
          <>
            <TextField label={words.name} value={duty.name} problem={missing(duty.name)} onChange={(name) => change({ name })} />
            <TextField label={words.whom} value={duty.whom} problem={missing(duty.whom)} onChange={(whom) => change({ whom })} />
            <TextField label={words.note} value={duty.note ?? ''} onChange={(note) => change({ note })} />
            <Options label={words.within} value={deadline.unit} options={UNITS.map((unit) => [unit, unitNames[unit]])} onChange={(unit) => set({ duty, removed, deadline: { ...deadline, unit } })} />
            {deadline.unit !== 'soon' && <NumberField label={unitNames[deadline.unit]} value={deadline.amount} problem={isDeadline(deadline) ? undefined : problem} onChange={(amount) => set({ duty, removed, deadline: { ...deadline, amount } })} />}
            <Options label={words.startsAt} value={duty.startsAt} options={STARTS.map((moment) => [moment, words.starts[startOf(moment, duty.when.personalData)]])} onChange={(startsAt) => change({ startsAt })} />
            <label class="check">
              <input type="checkbox" checked={duty.when.personalData} onChange={() => change({ when: { ...duty.when, personalData: !duty.when.personalData } })} />
              <span>{words.onlyPersonal}</span>
            </label>
            <SelectField label={words.minLevel} value={duty.when.minSeverity ?? ''} empty={words.allLevels} options={levels.map(({ id, name }) => [id, name])} onChange={(level) => change({ when: { ...duty.when, minSeverity: level || null } })} />
            {systems.length > 0 && <ManyOf label={words.someSystems} items={systems} value={duty.when.systems} onChange={(chosen) => change({ when: { ...duty.when, systems: chosen } })} />}
            {onRemove && (
              <label class="check">
                <input type="checkbox" checked={removed} onChange={() => set({ duty, deadline, removed: !removed })} />
                <span>{words.removeDuty}</span>
              </label>
            )}
          </>
        );
      }}
    </InlineForm>
  );
}
