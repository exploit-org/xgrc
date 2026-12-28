import type { IncidentDetail } from '../../model/api.gen.ts';
import { changeIncident } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { Options } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { MomentField } from '../form/MomentField.tsx';

const ANSWERS = ['YES', 'NO', 'UNKNOWN'] as const;

type Answer = Pick<IncidentDetail, 'personalData' | 'awareAt'>;

/** Whether personal data is affected, and since when somebody knows. The second answer starts the clocks. */
export function PersonalDataForm({ incident, onClose }: { readonly incident: IncidentDetail; onClose(): void }) {
  const words = text.incident.personal;
  const { personalData, awareAt } = incident;
  const check = ({ personalData: answer, awareAt: since }: Answer) => {
    if (answer !== 'YES') return undefined;
    if (since === null) return text.problem.required;

    if (Date.parse(since) > Date.now()) return text.incident.future;

    return Date.parse(since) < Date.parse(incident.times.noticed) ? text.incident.order(text.incident.moments.noticed, words.aware) : undefined;
  };

  return (
    <InlineForm<Answer>
      initial={{ personalData, awareAt }}
      check={check}
      onSave={(value, reason) => changeIncident(incident, { ...value, reason })}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <Options
            label={text.incident.steps.PERSONAL_DATA}
            value={value.personalData}
            options={ANSWERS.map((id) => [id, words[id]])}
            onChange={(next) => set({ personalData: next, awareAt: next === 'YES' ? (value.awareAt ?? new Date().toISOString()) : null })}
          />
          {value.personalData === 'YES' && <MomentField label={words.aware} value={value.awareAt} problem={problem} onChange={(next) => set({ ...value, awareAt: next })} />}
        </>
      )}
    </InlineForm>
  );
}
