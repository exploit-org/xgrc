import { useState } from 'preact/hooks';
import type { FieldChange, IncidentDetail, IncidentEvent } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { addedTo } from '../../util/incident.ts';
import { formatLocal } from '../../util/moment.ts';
import { Proofs, Written } from '../common/Content.tsx';
import { useFieldWords } from '../common/FieldWords.ts';
import { useFold } from '../common/Lines.tsx';
import { NoteForm } from './NoteForm.tsx';

/** Everything else that is closed is retired, and an incident is only over. */
const CLOSED = 'closed';
const FOLD = { most: 14, first: 10 };

type TimelineProps = {
  readonly incident: IncidentDetail;
  /** While an incident is open, the field for notes stands at the top of the page and not here. */
  readonly writing: boolean;
};

/** What people wrote and did, the newest first. Single changed values come only on demand. */
export function Timeline({ incident, writing }: TimelineProps) {
  const words = text.incident;
  const [all, setAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const { timeline } = incident;
  const notes = timeline.filter(({ kind }) => kind !== 'CHANGE');
  const { shown, more } = useFold(all ? timeline : notes, false, FOLD);

  return (
    <>
      {writing && adding && <NoteForm incident={incident} />}
      {writing && !adding && (
        <button type="button" class="button" onClick={() => setAdding(true)}>
          {words.note}
        </button>
      )}
      {notes.length < timeline.length && (
        <div class="tabs small-tabs" role="group" aria-label={words.timeline}>
          <button type="button" aria-pressed={!all} onClick={() => setAll(false)}>
            {words.onlyNotes}
          </button>
          <button type="button" aria-pressed={all} onClick={() => setAll(true)}>
            {words.everything}
          </button>
        </div>
      )}
      <ol class="timeline" aria-label={words.timeline}>
        {shown.map((event) => (
          <Event key={`${event.at}/${event.kind}/${event.number}/${event.request?.reasons.join()}`} event={event} duties={incident.duties} />
        ))}
      </ol>
      {more}
    </>
  );
}

type EventProps = { readonly event: IncidentEvent; readonly duties: IncidentDetail['duties'] };

function Event({ event: { at, by, kind, text: written, proofs, changes, request }, duties }: EventProps) {
  const fields = useFieldWords();
  const valueOf = ({ field, from, to }: FieldChange) => {
    const added = addedTo(from, to);

    return added === null ? text.assets.changeFrom(fields.valueOf(field, from), fields.valueOf(field, to)) : fields.valueOf(field, added);
  };

  return (
    <li data-kind={kind}>
      <p class="dim">
        <time dateTime={at}>{formatLocal(at)}</time>, {by}
      </p>
      {kind === 'REPORTED' && <p>{text.incident.reported}</p>}
      {request && <p class="dim">{requestWords(request, duties)}</p>}
      {written && <Written content={written} />}
      <Proofs proofs={proofs} />
      {changes.map(({ field, from, to }) => (
        <p key={`${field}/${to}`}>
          {field === CLOSED ? text.incidents.states.CLOSED : fields.nameOf(field)}: {valueOf({ field, from, to })}
        </p>
      ))}
    </li>
  );
}

/** What a reason was for and what became of it. Without that it is only a sentence that nobody understands later. */
function requestWords({ reasons, dutyId, state }: NonNullable<IncidentEvent['request']>, duties: IncidentDetail['duties']): string {
  const words = text.incident;
  const duty = duties.find(({ id }) => id === dutyId);
  const asked = reasons.map((reason) => (reason === 'NOTIFICATION_SKIPPED' && duty ? words.skipRequest(duty.name) : (words.requests[reason] ?? text.approvals.why)));

  return reasons.includes('INCIDENT_REOPENED') ? asked.join(', ') : [...asked, words.requestStates[state]].join(', ');
}
