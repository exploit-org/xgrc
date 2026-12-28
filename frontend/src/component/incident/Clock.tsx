import type { IncidentDuty } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { minutesLeft, usedSquares } from '../../util/incident.ts';
import { formatDuration, formatLocal, minutesBetween } from '../../util/moment.ts';
import { useNow } from '../../util/useNow.ts';
import { Mark } from '../common/Square.tsx';

/** How much time is left, in words. */
export function timeLeft(deadline: string | null, now: number): string {
  const left = minutesLeft({ deadline }, now);

  if (left === null) return text.rules.asSoon;

  return left < 0 ? text.incident.late(formatDuration(-left)) : text.incident.left(formatDuration(left));
}

/** @param startedAt when the time began, for a duty that has no number of hours */
export function Clock({ duty, startedAt }: { readonly duty: IncidentDuty; readonly startedAt: string | null }) {
  const words = text.incident;
  const now = useNow();
  const squares = usedSquares(duty, now);

  if (duty.state === 'NOT_STARTED') return <p class="dim">{words.startsLater[duty.startsAt]}</p>;

  return (
    <div class="clock" data-late={duty.state === 'OVERDUE' || undefined}>
      <p class="clock-time" role="timer">
        {duty.deadline === null && startedAt ? words.running(formatDuration(Math.max(0, minutesBetween(startedAt, new Date(now).toISOString())))) : timeLeft(duty.deadline, now)}
      </p>
      {squares && (
        <span class="squares" aria-hidden="true">
          {Array.from({ length: squares.all }, (_, index) => (
            <Mark key={index} color={index < squares.used ? (duty.state === 'OVERDUE' ? 'bad' : 'wait') : 'none'} />
          ))}
        </span>
      )}
      {duty.deadline && <p class="dim">{words.until(formatLocal(duty.deadline))}</p>}
    </div>
  );
}
