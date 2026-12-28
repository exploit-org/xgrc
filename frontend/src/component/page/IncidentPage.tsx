import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { incidentDetail, type IncidentDetail } from '../../model/api.gen.ts';
import { actOn, EditingContext } from '../../service/incidents.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { INCIDENT_COLORS, isBeingHandled } from '../../util/incident.ts';
import { formatLocal } from '../../util/moment.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay } from '../../util/time.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { wordsOf, Written } from '../common/Content.tsx';
import { Facts } from '../common/Facts.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { State } from '../common/Square.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { AssessForm } from '../incident/AssessForm.tsx';
import { CauseForm } from '../incident/CauseForm.tsx';
import { CloseForm } from '../incident/CloseForm.tsx';
import { Corrections } from '../incident/Corrections.tsx';
import { Delays } from '../incident/Delays.tsx';
import { Duties } from '../incident/Duties.tsx';
import { IncidentFacts, Part } from '../incident/IncidentFacts.tsx';
import { Keeping } from '../incident/Keeping.tsx';
import { Moments } from '../incident/Moments.tsx';
import { NextStep } from '../incident/NextStep.tsx';
import { NoteForm } from '../incident/NoteForm.tsx';
import { Timeline } from '../incident/Timeline.tsx';

/** Somebody else has to answer, or the work is over. */
const NO_STEPS: readonly IncidentDetail['nextStep']['kind'][] = ['WAIT', 'DONE'];

export function IncidentPage({ id }: { readonly id: string }) {
  const state = useResource(itemPath(API.incidents, id), incidentDetail);
  const erased = state.data?.erasedTexts;
  const seen = useRef(erased);

  // Open forms still have the text that somebody has just erased, so all of them start again.
  useEffect(() => {
    if (seen.current !== undefined && erased !== undefined && erased > seen.current) say(text.incident.textErased);

    seen.current = erased;
  }, [erased]);

  return <Answer state={state}>{(incident) => (incident.limited ? <OwnReport incident={incident} /> : <Incident key={incident.erasedTexts} incident={incident} />)}</Answer>;
}

/** Whoever reported it sees that it arrived, and what became of it. */
function OwnReport({ incident }: { readonly incident: IncidentDetail }) {
  return (
    <>
      <Top incident={incident} />
      <Section title={text.incident.times}>
        <Moments incident={incident} mayChange={false} />
      </Section>
    </>
  );
}

function Top({ incident, children }: { readonly incident: IncidentDetail; readonly children?: ComponentChildren }) {
  const { id, state, title, severity, reportedBy, reportedAt } = incident.summary;
  const status = [text.incidents.states[state], severity?.name].filter(Boolean).join(', ');

  return (
    <PageTop
      title={wordsOf(title)}
      crumbs={[[text.incidents.title, pathOf('incidents')]]}
      here={id}
      lead={
        <span class="incident-lead">
          <State color={INCIDENT_COLORS[state]}>
            <b>{status}</b>
          </State>
          <span class="dim">{text.incident.reportedBy(reportedBy.name, formatLocal(reportedAt))}</span>
        </span>
      }
    >
      {children}
    </PageTop>
  );
}

function Incident({ incident }: { readonly incident: IncidentDetail }) {
  const [part, edit] = useState<string | null>(null);
  const editing = useMemo(() => ({ part, edit }), [part]);
  const { summary } = incident;
  const mayChange = incident.mayChange && isBeingHandled(summary);
  const wasAssessed = summary.state !== 'REPORTED' && summary.state !== 'DISMISSED';

  return (
    <EditingContext.Provider value={editing}>
      <Top incident={incident}>
        <Actions incident={incident} part={part} onOpen={edit} />
      </Top>
      <Opened incident={incident} part={part} onClose={() => edit(null)} />
      <WaitingBox waiting={summary.waiting} />
      <Now incident={incident} mayChange={mayChange} />
      <Dismissal incident={incident} />
      <Section title={text.incident.facts}>
        <IncidentFacts incident={incident} mayChange={mayChange} />
      </Section>
      <Section title={text.incident.times}>
        <Moments incident={incident} mayChange={mayChange} />
      </Section>
      <Section title={text.incident.timeline}>
        <Timeline incident={incident} writing={incident.mayNote && !isBeingHandled(summary)} />
      </Section>
      {wasAssessed && <Afterwards incident={incident} mayChange={mayChange} />}
      <Delays delays={incident.delays} />
      <Keeping incident={incident} />
    </EditingContext.Provider>
  );
}

type OpenedProps = { readonly incident: IncidentDetail; readonly part: string | null; onClose(): void };

/** The way out of the state that the incident has now. */
function Actions({ incident: { summary, nextStep, mayClose, mayAssess }, part, onOpen }: { readonly incident: IncidentDetail; readonly part: string | null; onOpen(part: string | null): void }) {
  const words = text.incident;
  const possible = [
    { name: 'close', label: words.close, may: mayClose && isBeingHandled(summary) && nextStep.kind !== 'CLOSE' && summary.waiting === null },
    { name: 'reopen', label: words.reopen, may: mayClose && summary.state === 'CLOSED' },
    { name: 'assess', label: words.assess.again, may: mayAssess && summary.state === 'DISMISSED' }
  ];

  return (
    <>
      {possible
        .filter(({ may }) => may)
        .map(({ name, label }) => (
          <button key={name} type="button" class="button" aria-expanded={part === name} onClick={() => onOpen(part === name ? null : name)}>
            {label}
          </button>
        ))}
    </>
  );
}

function Opened({ incident, part, onClose }: OpenedProps) {
  const words = text.incident;

  switch (part) {
    case 'close':
      return (
        <Box>
          <CloseForm incident={incident} onClose={onClose} />
        </Box>
      );
    case 'reopen':
      return (
        <Box>
          <ReasonForm label={words.reopenWhy} action={words.reopen} onReason={(reason) => actOn(incident, 'reopening', { revision: incident.revision, reason })} onClose={onClose} />
        </Box>
      );
    case 'assess':
      return (
        <Box>
          <AssessForm incident={incident} onClose={onClose} />
        </Box>
      );
    default:
      return null;
  }
}

/** The first screen: what to do, and next to it who is waiting for an answer and for how long. */
function Now({ incident, mayChange }: { readonly incident: IncidentDetail; readonly mayChange: boolean }) {
  const words = text.incident;
  const { nextStep, duties } = incident;
  const hasStep = !NO_STEPS.includes(nextStep.kind);

  const isWriting = incident.mayNote && isBeingHandled(incident.summary);

  if (![hasStep, isWriting, duties.length > 0].includes(true)) return null;

  return (
    <div class="incident-now" data-single={duties.length === 0 || (!hasStep && !isWriting) || undefined}>
      {hasStep && <NextStep incident={incident} />}
      {duties.length > 0 && (
        <section class="incident-clocks" aria-label={words.clocks}>
          <p class="dim">{duties.every(({ decision }) => decision !== null) ? words.clocksDone : words.clocks}</p>
          <Duties incident={incident} mayChange={mayChange} />
        </section>
      )}
      {isWriting && <NoteForm incident={incident} />}
    </div>
  );
}

function Dismissal({ incident: { summary, assessment } }: { readonly incident: IncidentDetail }) {
  if (summary.state !== 'DISMISSED' || !assessment) return null;

  return (
    <Section title={text.incidents.states.DISMISSED}>
      <Written content={assessment.reason} />
      <p class="dim">{text.incidents.dismissedBy(assessment.decidedBy.name, formatDay(assessment.decidedAt))}</p>
    </Section>
  );
}

/** What the company learns. Improvements can still follow after the end. */
function Afterwards({ incident, mayChange }: { readonly incident: IncidentDetail; readonly mayChange: boolean }) {
  const words = text.incident;
  const { cause, causeUnknown, lessons, closedBy, summary } = incident;
  const none = <span class="dim">{text.common.notSaid}</span>;
  const form = (close: () => void) => <CauseForm incident={incident} onClose={close} />;

  return (
    <>
      <Section title={words.after}>
        <Facts>
          <Part part="cause" name={words.cause} mayChange={mayChange} form={form}>
            {causeUnknown ? words.causeUnknown : cause ? <Written content={cause} /> : none}
          </Part>
          <Part part="lessons" name={words.lessons} mayChange={mayChange} form={form}>
            {lessons ? <Written content={lessons} /> : none}
          </Part>
        </Facts>
      </Section>
      <Section title={words.corrections}>
        <Corrections incident={incident} mayChange={incident.mayChange} />
      </Section>
      {summary.closedAt && closedBy && <p class="dim after-lines">{words.closed(formatDay(summary.closedAt), closedBy.name)}</p>}
    </>
  );
}
