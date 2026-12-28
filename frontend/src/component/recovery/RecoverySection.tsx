import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { SystemDetail } from '../../model/api.gen.ts';
import { changeSystem } from '../../service/systems.ts';
import { text } from '../../text/text.ts';
import { formatDuration, minutesBetween } from '../../util/moment.ts';
import { pathOf } from '../../util/route.ts';
import { formatLoss, formatSpan } from '../../util/span.ts';
import type { SquareColor } from '../../util/square.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { Link } from '../common/Link.tsx';
import { Box, Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ImpactForm } from './ImpactForm.tsx';

type RecoveryProps = { readonly system: SystemDetail; readonly mayChange: boolean };

/** What the company promises itself about an outage, and next to it what really happened. */
export function RecoverySection({ system, mayChange }: RecoveryProps) {
  const words = text.recovery;
  const [open, setOpen] = useState(false);
  const { impact } = system.state;
  // An old test says for itself that a new one is due.
  const untested = system.recovery.lastTest === null && system.summary.recoveryGaps.includes('NOT_TESTED');

  return (
    <Section
      title={words.title}
      action={
        mayChange &&
        impact &&
        !open && (
          <button type="button" class="link quiet" onClick={() => setOpen(true)}>
            {text.common.change}
            <span class="visually-hidden"> {words.title}</span>
          </button>
        )
      }
    >
      {open && (
        <Box>
          <ImpactForm system={system} onClose={() => setOpen(false)} />
        </Box>
      )}
      {!open && !impact && <Unanswered mayChange={mayChange} onOpen={() => setOpen(true)} />}
      {!open && impact && !impact.current && mayChange && <StillRight system={system} onChange={() => setOpen(true)} />}
      {untested && <p class="open-question">{words.gaps.NOT_TESTED}</p>}
      {impact && <Targets system={system} />}
    </Section>
  );
}

function Unanswered({ mayChange, onOpen }: { readonly mayChange: boolean; onOpen(): void }) {
  const words = text.recovery;

  if (!mayChange) return <p class="open-question">{words.unanswered}</p>;

  return (
    <button type="button" class="button" onClick={onOpen}>
      {words.ask}
    </button>
  );
}

/** After a year the old answers stand below, and one click keeps them. */
function StillRight({ system, onChange }: { readonly system: SystemDetail; onChange(): void }) {
  const words = text.recovery;
  const action = useAction();
  const confirm = () => action.run(async () => void (await changeSystem(system, { confirmImpact: true })));

  return (
    <Box tone="ask">
      <p>
        <b>{words.stillRight}</b>
      </p>
      <div class="buttons">
        <button type="button" class="button button-main" disabled={action.busy} onClick={() => void confirm()}>
          {words.confirm}
        </button>
        <button type="button" class="button" onClick={onChange}>
          {text.common.change}
        </button>
      </div>
      <FormFailure failure={action.failure} />
    </Box>
  );
}

function Targets({ system }: { readonly system: SystemDetail }) {
  const words = text.recovery;
  const impact = system.state.impact!;
  const { lastTest, lastOutage, needs } = system.recovery;
  const why = [words.noticers[impact.noticedBy], impact.reason && words.reasons[impact.reason]].filter(Boolean).join(', ');
  const measured = [
    { name: words.lastTest, value: lastTest },
    { name: words.lastOutage, value: lastOutage }
  ];

  return (
    <>
      <dl class="targets">
        <Target name={words.mtd} short={words.abbreviations.mtd} value={formatSpan(impact.mtdMinutes)}>
          <span class="dim">{why}</span>
        </Target>
        <Target name={words.rto} short={words.abbreviations.rto} value={formatSpan(impact.rtoMinutes)}>
          {measured.map(({ name, value }) => (
            <Measured key={name} name={name} fits={value?.recoveryFits ?? null} old={value?.current === false} to={linkOf(value)}>
              {value ? `${formatDuration(value.recoveryMinutes)}, ${formatDay(value.at)}` : words.never}
              {value === lastTest && value?.current === false && <span class="open-question">. {words.testDue}</span>}
            </Measured>
          ))}
        </Target>
        <Target name={words.rpo} short={words.abbreviations.rpo} value={impact.rebuildable ? words.rebuildable : formatSpan(impact.rpoMinutes ?? 0)}>
          {!impact.rebuildable && (
            <>
              <NewestPoint system={system} />
              {measured
                .filter(({ value }) => value !== null && value.lossMinutes !== null)
                .map(({ name, value }) => (
                  <Measured key={name} name={name} fits={value!.lossFits} old={!value!.current} to={linkOf(value)}>
                    {words.lost(formatLoss(value!.lossMinutes!))}
                  </Measured>
                ))}
            </>
          )}
        </Target>
        <Target name={words.needs} value={null}>
          {needs.length === 0 && <span class="dim">{words.noneNeeded}</span>}
          {needs.map(({ id, name, rtoMinutes, fits }) => (
            <Measured key={id} name={<Link to={pathOf('systems', { id })}>{name}</Link>} fits={fits}>
              {rtoMinutes === null ? words.noTarget : `${words.rto.toLowerCase()} ${formatSpan(rtoMinutes)}`}
            </Measured>
          ))}
        </Target>
      </dl>
      <p class="hint">{words.answered(impact.answeredBy.name, formatDay(impact.answeredAt))}</p>
    </>
  );
}

function linkOf(value: SystemDetail['recovery']['lastTest']): string | null {
  if (value?.taskId) return pathOf('tasks', { id: value.taskId });

  return value?.incidentId ? pathOf('incidents', { id: value.incidentId }) : null;
}

type TargetProps = { readonly name: string; readonly short?: string; readonly value: string | null; readonly children: ComponentChildren };

/** The words come first, and the abbreviation that an auditor looks for stands behind them. */
function Target({ name, short, value, children }: TargetProps) {
  return (
    <div>
      <dt>
        {name} {short && <span class="dim">({short})</span>}
      </dt>
      <dd>
        <b>{value}</b>
        <div>{children}</div>
      </dd>
    </div>
  );
}

type MeasuredProps = { readonly name: ComponentChildren; readonly fits: boolean | null; /** It was good enough, but so long ago that it proves nothing any more. */ readonly old?: boolean; readonly to?: string | null; readonly children: ComponentChildren };

function Measured({ name, fits, old = false, to, children }: MeasuredProps) {
  const words = text.recovery;
  const color: SquareColor = fits === null ? 'empty' : !fits ? 'bad' : old ? 'wait' : 'ok';

  return (
    <p class="measured">
      <Mark color={color} title={fits === null ? undefined : fits ? words.within : words.missed} />
      <span class="measured-name">{to ? <Link to={to}>{name}</Link> : name}</span>
      <span class={fits === false ? 'problem' : 'dim'}>
        {children}
        {fits === false && <span class="visually-hidden">. {words.missed}</span>}
      </span>
    </p>
  );
}

/** Of several databases the worst one counts. */
function NewestPoint({ system: { recovery } }: { readonly system: SystemDetail }) {
  const words = text.recovery;
  const point = recovery.restorePoint;

  function describe(): string {
    if (!point) return words.noDatabase;
    if (point.state === 'NONE') return words.noPoint(point.assetName ?? '');
    if (point.state === 'UNKNOWN' || point.at === null) return words.unknownPoint(point.assetName ?? '');
    if (point.stopped) return words.stopped;

    const age = words.old(formatDuration(Math.max(0, minutesBetween(point.at, new Date().toISOString()))));

    return [age, point.unknown > 0 && words.alsoUnknown(point.unknown)].filter(Boolean).join(', ');
  }

  return (
    <Measured name={words.restorePoint} fits={point?.fits ?? null} to={point?.assetId ? pathOf('assets', { id: point.assetId }) : null}>
      {describe()}
    </Measured>
  );
}
