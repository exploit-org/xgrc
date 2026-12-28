import { accountRemoval, type AccountRemoval } from '../../model/api.gen.ts';
import { pathOfReview } from '../../service/reviews.ts';
import { text } from '../../text/text.ts';
import { array } from '../../util/schema.ts';
import type { SquareColor } from '../../util/square.ts';
import { formatDay } from '../../util/time.ts';
import { useResource } from '../../util/useResource.ts';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';

const REMOVALS = array(accountRemoval);
const COLORS: Readonly<Record<AccountRemoval['state'], SquareColor>> = { WAITING: 'wait', LATE: 'bad', REMOVED: 'ok' };
const ORDER: readonly AccountRemoval['state'][] = ['LATE', 'WAITING', 'REMOVED'];
const FOLD = { most: 25, first: 20 };

/** A decision removes nothing by itself. The next look at the place says whether the account is gone. */
export function Removals({ reviewId, count, done }: { readonly reviewId: string; readonly count: number; readonly done: number }) {
  const words = text.reviews;
  const removals = (useResource(pathOfReview(reviewId, 'removals'), REMOVALS).data ?? []).toSorted((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
  const { shown, more } = useFold(removals, false, FOLD);

  return (
    <Section title={words.removals} count={text.incidents.numbers.of(done, count)}>
      <Lines label={words.removals} class="lines review-removals">
        {shown.map(({ account, person, state, removedAt, dueBy }) => (
          <Line
            key={account.id}
            name={`removal/${account.id}`}
            start={<Mark color={COLORS[state]} />}
            title={
              <>
                {person?.name ?? account.login} {person && <span class="dim">{account.login}</span>}
              </>
            }
            detail={`${text.people.providers[account.provider]}, ${account.place}`}
            end={removedAt ? words.removedOn(formatDay(removedAt)) : <span class={state === 'LATE' ? 'problem' : undefined}>{(state === 'LATE' ? words.overdueSince : words.stillOpen)(formatDay(dueBy))}</span>}
          />
        ))}
      </Lines>
      {more}
    </Section>
  );
}
