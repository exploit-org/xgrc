import { useState } from 'preact/hooks';
import type { WorkItem } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { colorOfItem, dueState } from '../../util/due.ts';
import { shortened } from '../../util/sentence.ts';
import { pathOfItem } from '../../util/target.ts';
import { formatNearDay } from '../../util/time.ts';
import { useNow } from '../../util/useNow.ts';
import { Link } from '../common/Link.tsx';
import { timeLeft } from '../incident/Clock.tsx';
import { useWorkAction } from './useWorkAction.ts';
import { WorkAnswer, WorkButtons } from './WorkButtons.tsx';

/** The next thing to do, large and with its button. */
export function FirstItem({ item }: { readonly item: WorkItem }) {
  const work = useWorkAction(item);
  const [refusing, setRefusing] = useState(false);
  const { title, detail, why } = item;
  const about = [shortened(detail), why].filter(Boolean).join('. ');
  const path = pathOfItem(item);

  return (
    <section class="first-item" data-tone={colorOfItem(item) === 'bad' ? 'bad' : 'ask'} aria-label={text.home.next}>
      <Due item={item} />
      <h2>{path ? <Link class="" to={path}>{title}</Link> : title}</h2>
      {about && <p>{about}</p>}
      <div class="buttons">
        <WorkButtons item={item} work={work} large refusing={refusing} onRefuse={() => setRefusing(!refusing)} />
      </div>
      <WorkAnswer work={work} refusing={refusing} onClose={() => setRefusing(false)} />
    </section>
  );
}

function Due({ item: { dueAt, dueBy } }: { readonly item: WorkItem }) {
  const words = text.home;
  const now = useNow();

  if (dueAt) return <p class="first-item-due">{timeLeft(dueAt, now)}</p>;
  if (!dueBy) return null;

  const day = formatNearDay(dueBy, now);
  const state = dueState(dueBy, now);

  return <p class="first-item-due">{state === 'today' ? words.dueToday : state === 'overdue' ? words.overdue(day) : words.due(day)}</p>;
}
