import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { WorkItem } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { colorOfItem, dueState } from '../../util/due.ts';
import { pathOfItem } from '../../util/target.ts';
import { formatNearDay } from '../../util/time.ts';
import { useLeaving } from '../../util/useLeaving.ts';
import { useNow } from '../../util/useNow.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Mark } from '../common/Square.tsx';
import { timeLeft } from '../incident/Clock.tsx';
import { useWorkAction } from './useWorkAction.ts';
import { WorkAnswer, WorkButtons } from './WorkButtons.tsx';

type ListProps = { readonly items: readonly WorkItem[]; readonly label: string };
const FOLD = { most: 10, first: 7 };
const LONG_FOLD = { most: 16, first: 12 };

/** What the person can do now, each with its button. */
export function TodoLines({ items, label }: ListProps) {
  const { shown, more } = useFold(items, false, LONG_FOLD);
  const present = useLeaving(shown, ({ id }) => id);

  return (
    <>
      <Lines class="lines work-lines" label={label} shift={present.map(({ item }) => item.id).join()}>
        {present.map(({ item, leaving }) => (
          <TodoLine key={item.id} item={item} leaving={leaving} />
        ))}
      </Lines>
      {more}
    </>
  );
}

function TodoLine({ item, leaving }: { readonly item: WorkItem; readonly leaving: boolean }) {
  const work = useWorkAction(item);
  const [refusing, setRefusing] = useState(false);
  const hasAnswer = work.failure !== null || work.notDone.length > 0 || refusing;

  return (
    <>
      <ItemLine
        item={item}
        leaving={leaving}
        end={
          <>
            <Due item={item} />
            {!leaving && <WorkButtons item={item} work={work} refusing={refusing} onRefuse={() => setRefusing(!refusing)} />}
          </>
        }
      />
      {hasAnswer && (
        <li class="line-answer">
          <WorkAnswer work={work} refusing={refusing} onClose={() => setRefusing(false)} />
        </li>
      )}
    </>
  );
}

/** Mine as well, but somebody or something else is next. */
export function WaitingLines({ items, label }: ListProps) {
  const { shown, more } = useFold(items, false, FOLD);

  return (
    <>
      <Lines class="lines work-lines" label={label}>
        {shown.map((item) => (
          <ItemLine key={item.id} item={item} end={<Wait item={item} />} />
        ))}
      </Lines>
      {more}
    </>
  );
}

/** @param total all of them, when the server has sent only the first ones */
export function OtherLines({ items, label, total }: ListProps & { readonly total: number }) {
  const { shown, more } = useFold(items, false, FOLD);

  return (
    <>
      <Lines class="lines work-lines" label={label}>
        {shown.map((item) => (
          <ItemLine
            key={item.id}
            item={item}
            end={
              <>
                {item.waiting ? <Wait item={item} /> : <Due item={item} />}
                <OwnerPicture owner={item.owner} asked={false} />
              </>
            }
          />
        ))}
      </Lines>
      {more}
      {!more && total > items.length && <p class="dim">{text.common.more(total - items.length)}</p>}
    </>
  );
}

export function UpcomingLines({ items, label }: ListProps) {
  const now = useNow();

  return (
    <Lines class="lines work-lines" label={label}>
      {items.map((item) => (
        <Line key={item.id} name={item.id} to={pathOfItem(item)} start={<Mark color="none" />} title={item.title} detail={item.detail} end={item.dueBy && text.home.due(formatNearDay(item.dueBy, now))} />
      ))}
    </Lines>
  );
}

type ItemLineProps = { readonly item: WorkItem; readonly end: ComponentChildren; readonly leaving?: boolean };

function ItemLine({ item, end, leaving = false }: ItemLineProps) {
  const color = colorOfItem(item);
  const start = (
    <>
      <Mark color={color} />
      {color === 'bad' && <span class="visually-hidden">{text.status.BROKEN}</span>}
    </>
  );

  return <Line name={item.id} to={pathOfItem(item)} leaving={leaving} start={start} title={item.title} detail={item.detail} end={end} />;
}

function Due({ item: { dueAt, dueBy } }: { readonly item: WorkItem }) {
  const now = useNow();

  if (dueAt) return <span class="number problem">{timeLeft(dueAt, now)}</span>;
  if (!dueBy) return null;

  const state = dueState(dueBy, now);

  return <span class={state === 'overdue' ? 'number problem' : 'number'}>{state === 'today' ? text.home.today : formatNearDay(dueBy, now)}</span>;
}

/** Who or what is next, and nothing that the person could press. */
function Wait({ item: { waiting } }: { readonly item: WorkItem }) {
  const words = text.home;
  const now = useNow();

  if (!waiting) return null;

  switch (waiting.reason) {
    case 'SECOND_PERSON':
      return <span>{waiting.missingRole ? words.nobodyYet(waiting.missingRole.group) : words.decides(waiting.names)}</span>;
    case 'MORE_TIME':
      return <span>{waiting.until && words.until(formatNearDay(waiting.until, now))}</span>;
    default:
      return <span>{words.nextCheck}</span>;
  }
}
