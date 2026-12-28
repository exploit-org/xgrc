import type { IncidentDetail, IncidentDuty } from '../../model/api.gen.ts';
import { useEditing } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { waitsFor } from '../../util/confirmers.ts';
import { formatLocal } from '../../util/moment.ts';
import type { SquareColor } from '../../util/square.ts';
import { Proofs, Written } from '../common/Content.tsx';
import { Box } from '../common/PageTop.tsx';
import { State } from '../common/Square.tsx';
import { Clock } from './Clock.tsx';
import { DutyForm } from './DutyForm.tsx';

const COLORS: Readonly<Record<IncidentDuty['state'], SquareColor>> = { NOT_STARTED: 'empty', RUNNING: 'wait', OVERDUE: 'bad', DONE: 'ok', SKIPPED: 'none' };

type DutiesProps = { readonly incident: IncidentDetail; readonly mayChange: boolean };

/** Everybody who has to be told, the first deadline first. */
export function Duties({ incident, mayChange }: DutiesProps) {
  const { duties, awareAt, times, nextStep } = incident;

  if (duties.length === 0) return <p class="dim">{text.incident.noDuties}</p>;

  return (
    <ul class="duties" aria-label={text.incident.clocks}>
      {duties.map((duty) => (
        <li key={duty.id}>
          <State color={COLORS[duty.state]}>
            <b>{duty.name}</b>
          </State>
          {duty.note && <p class="dim">{duty.note}</p>}
          {duty.decision ? <Decided decision={duty.decision} /> : <Clock duty={duty} startedAt={duty.startsAt === 'AWARE' ? awareAt : times.noticed} />}
          {duty.waiting && <p class="open-question">{waitsFor(duty.waiting.confirmers, duty.waiting.missingRole)}</p>}
          {mayChange && !duty.decision && !duty.waiting && nextStep.dutyId !== duty.id && <Answers incident={incident} duty={duty} />}
        </li>
      ))}
    </ul>
  );
}

function Decided({ decision: { done, at, reason, proofs, decidedBy } }: { readonly decision: NonNullable<IncidentDuty['decision']> }) {
  const words = text.incident;

  return (
    <>
      <p class="dim">{done && at ? words.toldOn(formatLocal(at), decidedBy.name) : words.notToldBy(decidedBy.name)}</p>
      {reason && <Written content={reason} />}
      <Proofs proofs={proofs} />
    </>
  );
}

function Answers({ incident, duty }: { readonly incident: IncidentDetail; readonly duty: IncidentDuty }) {
  const words = text.incident;
  const { part, edit } = useEditing();
  const [told, notTold] = [`duty/${duty.id}`, `skip/${duty.id}`];

  if (part === told || part === notTold)
    return (
      <Box>
        <DutyForm key={part} incident={incident} duty={duty} told={part === told} onClose={() => edit(null)} />
      </Box>
    );

  return (
    <div class="buttons">
      <button type="button" class="button small" onClick={() => edit(told)}>
        {words.told}
        <span class="visually-hidden"> {duty.name}</span>
      </button>
      <button type="button" class="link quiet" onClick={() => edit(notTold)}>
        {words.notTold}
        <span class="visually-hidden"> {duty.name}</span>
      </button>
    </div>
  );
}
