import type { IncidentDetail } from '../../model/api.gen.ts';
import { changeIncident } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { timeProblemOf, withMoment, type MomentName } from '../../util/incident.ts';
import { InlineForm } from '../form/InlineForm.tsx';
import { MomentField } from '../form/MomentField.tsx';

type MomentFormProps = { readonly incident: IncidentDetail; readonly name: MomentName; onClose(): void };

/** One time of the incident. Nobody has to know all of them. */
export function MomentForm({ incident, name, onClose }: MomentFormProps) {
  const { times } = incident;

  return (
    <InlineForm initial={times[name] ?? new Date().toISOString()} check={(value: string | null) => momentProblem(times, name, value)} onSave={(value, reason) => changeIncident(incident, { times: withMoment(times, name, value), reason })} onClose={onClose}>
      {(value, set, problem) => <MomentField label={text.incident.moments[name]} value={value} problem={problem} optional={name !== 'noticed'} onChange={set} />}
    </InlineForm>
  );
}

function momentProblem(times: IncidentDetail['times'], name: MomentName, value: string | null): string | undefined {
  const words = text.incident;

  if (value === null) return name === 'noticed' ? text.problem.required : undefined;

  const problem = timeProblemOf(times, name, value, Date.now());

  if (!problem) return undefined;

  return problem.kind === 'future' ? words.future : words.order(words.moments[problem.earlier], words.moments[problem.later]);
}
