import { API } from '../../constant/api.ts';
import { method as methodSchema, type DueDays, type Method } from '../../model/api.gen.ts';
import { changeMethod } from '../../service/method.ts';
import { say } from '../../service/toast.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

/** The most dangerous first. It never has more days than the next one. */
const LEVELS = [
  ['critical', 'CRITICAL'],
  ['high', 'HIGH'],
  ['medium', 'MEDIUM'],
  ['low', 'LOW']
] as const;
const MOST_DAYS = 365;
const WHOLE = /^\d{1,3}$/;

type Level = keyof DueDays;
type Written = Readonly<Record<Level, string>>;

/** How many days a repair may take. Less time counts at once, more of it needs a second person. */
export function DueDaysPage() {
  return (
    <>
      <PageTop title={text.dueDays.title} crumbs={[[text.controls.title, pathOf('controls')]]} />
      <Answer state={useResource(API.method, methodSchema)}>{(method) => <Days key={method.revision} method={method} />}</Answer>
    </>
  );
}

function Days({ method }: { readonly method: Method }) {
  const lead = useLead();
  const { dueDays, waiting } = method;
  const save = async (written: Written, reason: string | null) => {
    if (await changeMethod(method, { dueDays: toDays(written), reason })) say(text.common.saved);
  };

  return (
    <>
      <WaitingBox waiting={waiting} locked />
      {lead && !waiting ? (
        <InlineForm<Written> initial={{ critical: String(dueDays.critical), high: String(dueDays.high), medium: String(dueDays.medium), low: String(dueDays.low) }} check={problemOf} needsReason={(written) => isLonger(written, dueDays)} onSave={save}>
          {(written, set, problem) => (
            <>
              <ul class="plain due-days">
                {LEVELS.map(([level, name]) => (
                  <li key={level}>
                    <label for={`days-${level}`}>{text.severity[name]}</label>
                    <input id={`days-${level}`} type="text" inputMode="numeric" autoComplete="off" value={written[level]} aria-invalid={problem !== undefined} onInput={(event) => set({ ...written, [level]: event.currentTarget.value })} />
                    <span class="dim">{text.dueDays.days}</span>
                  </li>
                ))}
              </ul>
              {problem && (
                <p class="problem" role="alert">
                  {problem}
                </p>
              )}
            </>
          )}
        </InlineForm>
      ) : (
        <ul class="plain due-days">
          {LEVELS.map(([level, name]) => (
            <li key={level}>
              <span>{text.severity[name]}</span>
              <span class="number">{dueDays[level]}</span>
              <span class="dim">{text.dueDays.days}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function toDays(written: Written): DueDays {
  return { critical: Number(written.critical), high: Number(written.high), medium: Number(written.medium), low: Number(written.low) };
}

function isLonger(written: Written, { critical, high, medium, low }: DueDays): boolean {
  const next = toDays(written);

  return next.critical > critical || next.high > high || next.medium > medium || next.low > low;
}

function problemOf(written: Written): string | undefined {
  const isWhole = Object.values(written).every((days) => WHOLE.test(days.trim()) && Number(days) <= MOST_DAYS);
  const { critical, high, medium, low } = toDays(written);

  if (!isWhole) return text.dueDays.whole;

  return critical <= high && high <= medium && medium <= low ? undefined : text.dueDays.order;
}
