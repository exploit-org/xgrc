import type { ComponentChildren } from 'preact';
import { API } from '../../constant/api.ts';
import { myWork, type MyWork, type Work, type WorkItem } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { useResource } from '../../util/useResource.ts';
import { IgnoredRole } from '../access/IgnoredRole.tsx';
import { AreaLines } from '../area/AreaLines.tsx';
import { NewAreas } from '../area/NewAreas.tsx';
import { Section } from '../common/PageTop.tsx';
import { FailedApprovals } from '../policy/FailedApprovals.tsx';
import { FirstItem } from './FirstItem.tsx';
import { Offers } from './Offers.tsx';
import { OtherLines, TodoLines, UpcomingLines, WaitingLines } from './WorkLines.tsx';

type WorkViewProps = {
  readonly work: Work;
  /** Next to the title of the areas. */
  readonly beside?: ComponentChildren;
  readonly children?: ComponentChildren;
};

/** One list for everybody: the most urgent thing is always first and large, then what waits for an answer and the rest, then what others do, and how the areas stand. */
export function WorkView({ work: { todo, waiting, upcoming, others, otherCount, newAreas, areas }, beside, children }: WorkViewProps) {
  const words = text.home;
  const { data, failure } = useResource(API.myWork, myWork);
  const offers = data?.proposals ?? [];
  const isLoading = data === null && failure === null;
  // Until the offers are there, their items stay out. Otherwise the list would change before the eyes, as if something was done.
  const [first, ...rest] = todo.filter((item) => !(isLoading ? item.kind === 'OWNERSHIP' : isOffered(item, offers)));

  return (
    <>
      {first ? <FirstItem key={first.id} item={first} /> : offers.length === 0 && !isLoading && <Calm />}
      <IgnoredRole />
      <FailedApprovals />
      <Offers offers={offers} />
      {rest.length > 0 && (
        <Section title={words.next} count={rest.length}>
          <TodoLines items={rest} label={words.next} />
        </Section>
      )}
      {waiting.length > 0 && (
        <Section title={words.waiting} count={waiting.length}>
          <WaitingLines items={waiting} label={words.waiting} />
        </Section>
      )}
      {others.length > 0 && (
        <Section title={words.others} count={otherCount}>
          <OtherLines items={others} label={words.others} total={otherCount} />
        </Section>
      )}
      {upcoming.length > 0 && (
        <Section title={words.upcoming}>
          <UpcomingLines items={upcoming} label={words.upcoming} />
        </Section>
      )}
      {areas.length > 0 && (
        <Section title={words.areas} action={beside}>
          <NewAreas areas={newAreas} />
          <AreaLines areas={areas} />
        </Section>
      )}
      {children}
    </>
  );
}

/** An offer has its own line with two buttons. */
function isOffered({ kind, action: { target } }: WorkItem, offers: MyWork['proposals']): boolean {
  return kind === 'OWNERSHIP' && offers.some(({ id }) => id === target.id);
}

export function Calm() {
  return (
    <p class="calm-box" role="status">
      {text.home.calm}
    </p>
  );
}
