import type { IncidentDetail } from '../../model/api.gen.ts';
import { useEditing } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { DATA_LOSS, MOMENTS, type MomentName } from '../../util/incident.ts';
import { formatDuration, formatLocal } from '../../util/moment.ts';
import { Box } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { MomentForm } from './MomentForm.tsx';

/** The times of an incident as one line from left to right. Each of them opens its own field. */
export function Moments({ incident, mayChange }: { readonly incident: IncidentDetail; readonly mayChange: boolean }) {
  const words = text.incident;
  const { part, edit } = useEditing();
  const { times } = incident;
  const open = [...MOMENTS, DATA_LOSS].find((name) => part === name);
  // Without an outage nothing can work again. Somebody who only reads needs no empty places.
  const shown = MOMENTS.filter((name) => times[name] !== null || (mayChange && (name !== 'restored' || times.stopped !== null)));

  const content = (name: MomentName) => (
    <>
      <Mark color={times[name] ? 'ok' : 'empty'} />
      <span>{words.moments[name]}</span>
      <span class={times[name] ? 'moment-time' : 'dim'}>{times[name] ? formatLocal(times[name]) : text.common.notSaid}</span>
    </>
  );

  return (
    <>
      <ol class="moments" aria-label={words.times}>
        {shown.map((name) => (
          <li key={name}>
            {mayChange ? (
              <button type="button" aria-expanded={open === name} onClick={() => edit(open === name ? null : name)}>
                {content(name)}
              </button>
            ) : (
              <div>{content(name)}</div>
            )}
          </li>
        ))}
      </ol>
      <DataLoss times={times} mayChange={mayChange} />
      {open && (
        <Box>
          <MomentForm key={`${open}/${incident.revision}`} incident={incident} name={open} onClose={() => edit(null)} />
        </Box>
      )}
      <Durations incident={incident} />
    </>
  );
}

/** Only when data was lost, or when an outage makes that likely. Otherwise one quiet click says so. */
function DataLoss({ times, mayChange }: { readonly times: IncidentDetail['times']; readonly mayChange: boolean }) {
  const words = text.incident;
  const { part, edit } = useEditing();
  const lost = times[DATA_LOSS];
  const isLikely = lost !== null || times.stopped !== null;

  if (!isLikely && !mayChange) return null;

  return (
    <p class="data-loss">
      {isLikely && (
        <>
          <span class="dim">{words.moments[DATA_LOSS]}</span> {lost ? formatLocal(lost) : <span class="dim">{text.common.notSaid}</span>}{' '}
        </>
      )}
      {mayChange && (
        <button type="button" class="link quiet" aria-expanded={part === DATA_LOSS} onClick={() => edit(part === DATA_LOSS ? null : DATA_LOSS)}>
          {isLikely ? text.common.change : words.dataLost}
          {isLikely && <span class="visually-hidden"> {words.moments[DATA_LOSS]}</span>}
        </button>
      )}
    </p>
  );
}

/** Only what two known times say. */
function Durations({ incident: { summary } }: { readonly incident: IncidentDetail }) {
  const words = text.incident.durations;
  const known = (
    [
      ['DETECT', summary.detectMinutes],
      ['CONTAIN', summary.containMinutes],
      ['RECOVER', summary.recoverMinutes],
      ['OUTAGE', summary.outageMinutes]
    ] as const
  ).flatMap(([kind, minutes]) => (minutes === null ? [] : [{ kind, minutes }]));

  if (known.length === 0) return null;

  return (
    <dl class="durations">
      {known.map(({ kind, minutes }) => (
        <div key={kind}>
          <dt>{words[kind]}</dt>
          <dd>{formatDuration(minutes)}</dd>
        </div>
      ))}
    </dl>
  );
}
