import { useEffect, useRef, useState } from 'preact/hooks';
import type { IncidentDetail } from '../../model/api.gen.ts';
import { changeIncident, useEditing } from '../../service/incidents.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import type { MomentName } from '../../util/incident.ts';
import { useAction } from '../../util/useAction.ts';
import { FormFailure } from '../form/Form.tsx';
import { AssessForm } from './AssessForm.tsx';
import { CauseForm } from './CauseForm.tsx';
import { CloseForm } from './CloseForm.tsx';
import { CorrectionForm } from './CorrectionForm.tsx';
import { DutyForm } from './DutyForm.tsx';
import { MomentForm } from './MomentForm.tsx';

type StepProps = { readonly incident: IncidentDetail };

/** What to do now, with its answer in the same place. Everything else on the page can wait. */
export function NextStep({ incident }: StepProps) {
  const words = text.incident;
  const { nextStep, duties, mayAssess, mayChange } = incident;
  const duty = duties.find(({ id }) => id === nextStep.dutyId);
  const may = nextStep.kind === 'ASSESS' ? mayAssess : mayChange;
  const title = useRef<HTMLHeadingElement>(null);
  const step = `${nextStep.kind}/${nextStep.dutyId}`;
  const seen = useRef(step);

  // The button that was pressed is gone, and the keyboard would start again at the top of the page.
  useEffect(() => {
    if (seen.current !== step && document.activeElement === document.body) title.current?.focus({ preventScroll: true });

    seen.current = step;
  }, [step]);

  return (
    <section class="incident-next" aria-label={words.next}>
      <p class="dim">{words.next}</p>
      <h2 ref={title} tabIndex={-1}>
        {duty ? duty.name : words.steps[nextStep.kind]}
      </h2>
      {may && <Step key={step} incident={incident} />}
    </section>
  );
}

function Step({ incident }: StepProps) {
  const { nextStep, revision, summary } = incident;

  switch (nextStep.kind) {
    case 'ASSESS':
      return <AssessForm key={revision} incident={incident} titled />;
    case 'CONTAIN':
      return <Contain incident={incident} />;
    case 'NOTIFY':
      return <Notify incident={incident} dutyId={nextStep.dutyId} />;
    case 'RESTORE':
      return <Reached incident={incident} name="restored" action={text.incident.working} />;
    case 'PERSONAL_DATA':
      return <PersonalData incident={incident} />;
    case 'EXPLAIN':
      return <CauseForm key={revision} incident={incident} />;
    case 'CORRECT':
      return <Correct incidentId={summary.id} revision={revision} />;
    case 'CLOSE':
      return <CloseForm key={revision} incident={incident} />;
    default:
      return null;
  }
}

/** One click, because this answer starts the clocks of the law. Whoever does not know it yet goes on with the work. */
function PersonalData({ incident }: StepProps) {
  const words = text.incident;
  const action = useAction();
  const answer = (personalData: 'YES' | 'NO') => action.run(async () => void (await changeIncident(incident, { personalData, awareAt: personalData === 'YES' ? new Date().toISOString() : null })));

  return (
    <>
      <div class="buttons">
        {(['YES', 'NO'] as const).map((id) => (
          <button key={id} type="button" class="button" disabled={action.busy} onClick={() => void answer(id)}>
            {words.personal[id]}
          </button>
        ))}
      </div>
      <FormFailure failure={action.failure} />
      {incident.times.contained === null && (
        <>
          <h2>{words.steps.CONTAIN}</h2>
          <Contain incident={incident} />
        </>
      )}
    </>
  );
}

/** The usual first actions, because nobody remembers them at night. */
function Contain({ incident }: StepProps) {
  return (
    <>
      <ul class="bullets">
        {text.incident.containTips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
      <Reached incident={incident} name="contained" action={text.incident.contained} />
    </>
  );
}

type ReachedProps = StepProps & { readonly name: MomentName; readonly action: string };

/** Mostly somebody says it in the moment when it is true. An earlier time takes one more click. */
function Reached({ incident, name, action: label }: ReachedProps) {
  const [earlier, setEarlier] = useState(false);
  const action = useAction();
  const reach = () =>
    action.run(async () => {
      const done = await changeIncident(incident, { times: { ...incident.times, [name]: new Date().toISOString() } });

      if (done) say(label);
    });

  if (earlier) return <MomentForm incident={incident} name={name} onClose={() => setEarlier(false)} />;

  return (
    <>
      <div class="buttons">
        <button type="button" class="button button-main" disabled={action.busy} onClick={() => void reach()}>
          {label}
        </button>
        <button type="button" class="button" onClick={() => setEarlier(true)}>
          {text.incidentReport.earlier}
        </button>
      </div>
      <FormFailure failure={action.failure} />
    </>
  );
}

function Notify({ incident, dutyId }: StepProps & { readonly dutyId: string | null }) {
  const words = text.incident;
  const { part, edit } = useEditing();
  const duty = incident.duties.find(({ id }) => id === dutyId);

  if (!duty) return null;

  const [told, notTold] = [`duty/${duty.id}`, `skip/${duty.id}`];

  if (part === told || part === notTold) return <DutyForm key={part} incident={incident} duty={duty} told={part === told} onClose={() => edit(null)} />;

  return (
    <>
      <p>{duty.whom}</p>
      <div class="buttons">
        <button type="button" class="button button-main" onClick={() => edit(told)}>
          {words.told}
        </button>
        <button type="button" class="button" onClick={() => edit(notTold)}>
          {words.notTold}
        </button>
      </div>
    </>
  );
}

function Correct({ incidentId, revision }: { readonly incidentId: string; readonly revision: number }) {
  const { edit } = useEditing();

  return (
    <>
      <CorrectionForm key={revision} incidentId={incidentId} revision={() => Promise.resolve(revision)} />
      <button type="button" class="link quiet" onClick={() => edit('noCorrection')}>
        {text.incident.noCorrection}
      </button>
    </>
  );
}
