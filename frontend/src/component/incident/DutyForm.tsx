import type { IncidentDetail, IncidentDuty } from '../../model/api.gen.ts';
import { actOn } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { hasProof, NOTHING_ATTACHED, toProofs } from '../../util/proof.ts';
import { AreaField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { MomentField } from '../form/MomentField.tsx';
import { ProofsField } from '../form/ProofsField.tsx';

type DutyFormProps = { readonly incident: IncidentDetail; readonly duty: IncidentDuty; readonly told: boolean; onClose(): void };

/** Somebody was told and when, or nobody is told and why. The second answer waits for another person. */
export function DutyForm({ incident, duty, told, onClose }: DutyFormProps) {
  const words = text.incident;
  const send = (body: object) => actOn(incident, `notifications/${encodeURIComponent(duty.id)}`, { revision: incident.revision, ...body });

  const timeProblem = (at: string | null) => {
    if (at === null) return text.problem.required;
    if (Date.parse(at) > Date.now()) return words.future;

    return Date.parse(at) < Date.parse(incident.summary.noticedAt) ? words.order(words.moments.noticed, words.told) : undefined;
  };

  if (!told)
    return (
      <InlineForm initial="" action={words.notTold} check={(reason) => (reason.trim() === '' ? text.problem.required : undefined)} onSave={(reason) => send({ done: false, at: null, reason: reason.trim(), proofs: [] })} onClose={onClose}>
        {(reason, set, problem) => <AreaField label={words.notToldWhy} hint={text.approvals.whyHint} value={reason} problem={problem} onChange={set} />}
      </InlineForm>
    );

  return (
    <InlineForm
      initial={{ at: new Date().toISOString() as string | null, attached: NOTHING_ATTACHED }}
      check={({ at, attached }) => timeProblem(at) ?? (hasProof(attached) ? undefined : text.file.needed)}
      onSave={({ at, attached }) => send({ done: true, at, reason: null, proofs: toProofs(attached) })}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <MomentField label={words.toldWhen} value={value.at} problem={problem && timeProblem(value.at)} onChange={(at) => set({ ...value, at })} />
          <ProofsField label={words.proof} value={value.attached} problem={problem && !timeProblem(value.at) ? problem : undefined} onChange={(attached) => set({ ...value, attached })} />
        </>
      )}
    </InlineForm>
  );
}
