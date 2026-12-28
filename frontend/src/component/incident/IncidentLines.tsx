import type { IncidentSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { INCIDENT_COLORS, isBeingHandled } from '../../util/incident.ts';
import { formatDuration } from '../../util/moment.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay } from '../../util/time.ts';
import { useNow } from '../../util/useNow.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { wordsOf } from '../common/Content.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Mark } from '../common/Square.tsx';
import { timeLeft } from './Clock.tsx';

type IncidentLinesProps = {
  readonly incidents: readonly IncidentSummary[];
  readonly label: string;
  /** Without columns for a first page, where only the open ones are. */
  readonly short?: boolean;
};

/** What happened, where, how bad it is, and what time it takes. */
export function IncidentLines({ incidents, label, short = false }: IncidentLinesProps) {
  const now = useNow();

  function statusOf({ state, nextDeadline, overdue }: IncidentSummary) {
    if (nextDeadline === null) return text.incidents.states[state];

    return <b class={overdue ? 'problem' : undefined}>{timeLeft(nextDeadline, now)}</b>;
  }

  function detailOf({ dismissal, systems, personalData, state }: IncidentSummary) {
    if (dismissal) return wordsOf(dismissal.reason);
    if (personalData === 'UNKNOWN' && isBeingHandled({ state })) return <span class="open-question">{text.incident.steps.PERSONAL_DATA}</span>;

    return systems.map(({ name }) => name).join(', ');
  }

  return (
    <Lines label={label} class={short ? 'lines' : 'lines incidents'}>
      {incidents.map((incident) => {
        const { id, title, state, severity, lead, noticedAt, outageMinutes, dismissal } = incident;

        return (
          <Line
            key={id}
            name={`incident/${id}`}
            to={pathOf('incidents', { id })}
            start={<Mark color={INCIDENT_COLORS[state]} />}
            title={<span class={title.erased ? 'erased' : undefined}>{wordsOf(title)}</span>}
            detail={detailOf(incident)}
            end={
              dismissal ? (
                text.incidents.dismissedBy(dismissal.decidedBy.name, formatDay(dismissal.decidedAt))
              ) : (
                <>
                  <span class="incident-level">{severity?.name}</span>
                  <span class="incident-status">{statusOf(incident)}</span>
                  {!short && <span class="incident-day">{formatDay(noticedAt)}</span>}
                  {!short && <span class="incident-outage">{outageMinutes !== null && `${text.incidents.outage} ${formatDuration(outageMinutes)}`}</span>}
                  {lead ? <OwnerPicture owner={lead} /> : <span />}
                </>
              )
            }
          />
        );
      })}
    </Lines>
  );
}
