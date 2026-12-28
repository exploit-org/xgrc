import { useRef } from 'preact/hooks';
import type { AccessReviewDetail, ReviewedPlace } from '../../model/api.gen.ts';
import { reviewedAccountPage } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { router } from '../../service/navigation.ts';
import { keepRest, pathOfReview } from '../../service/reviews.ts';
import { text } from '../../text/text.ts';
import { FEW } from '../../util/filters.ts';
import { firstOf, groupsOf, isClosed, leftOf, type Flag } from '../../util/review.ts';
import { changeRoute, pathOf } from '../../util/route.ts';
import { formatCount } from '../../text/plural.ts';
import { formatMonth } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { NextRowContext, useNextRow } from '../../util/useNextRow.ts';
import { usePaged } from '../../util/usePaged.ts';
import { OwnerName } from '../common/Avatar.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { Tabs } from '../common/Tabs.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ReviewAccounts } from './ReviewAccounts.tsx';

const TABS = ['OPEN', 'KEPT', 'REMOVED'] as const;
type Tab = (typeof TABS)[number];
const FIRST = 50;

type PlaceViewProps = { readonly review: AccessReviewDetail; readonly place: ReviewedPlace; readonly route: Route };

/** One place of one reviewer: first everybody who could be wrong, and then the rest in one click. */
export function PlaceView({ review, place, route }: PlaceViewProps) {
  const words = text.reviews;
  const { summary } = review;
  const tab = TABS.find((name) => name === route.tab) ?? 'OPEN';
  const counts: Readonly<Record<Tab, number>> = { OPEN: place.accounts - place.decided, KEPT: place.kept, REMOVED: place.removed };
  const next = useRef<number | null>(null);
  const set = (change: Parameters<typeof changeRoute>[1]) => router().replace(changeRoute(route, change));

  return (
    <NextRowContext.Provider value={next}>
      <PageTop
        title={`${text.people.providers[place.provider]}, ${place.place}`}
        crumbs={[
          [words.tab, pathOf('people', { tab: 'reviews' })],
          [words.title(formatMonth(summary.startedAt)), pathOf('reviews', { id: summary.id })]
        ]}
        here={words.reviewerShort}
        lead={
          <>
            {words.progress(place.decided, place.accounts)}. <OwnerName owner={place.reviewer} asked={false} />
          </>
        }
      >
        {place.accounts > FEW && <input class="search" type="search" aria-label={text.common.search} placeholder={text.common.search} value={route.query} onInput={(event) => set({ query: event.currentTarget.value })} />}
      </PageTop>
      <Tabs tabs={TABS.map((id) => ({ id, name: words.tabs[id], count: counts[id] }))} value={tab} label={words.places} onChange={(id) => set({ tab: id === 'OPEN' ? '' : id })} />
      {tab === 'OPEN' ? <Open key={route.query} review={review} place={place} query={route.query} /> : <Decided key={`${tab}/${route.query}`} review={review} place={place} state={tab} query={route.query} />}
    </NextRowContext.Provider>
  );
}

type PartProps = { readonly review: AccessReviewDetail; readonly place: ReviewedPlace; readonly query: string };

function useAccounts({ review, place, query }: PartProps, filter: Readonly<Record<string, string>>, first = FIRST) {
  const { provider, place: name } = place;

  const page = usePaged(pathOfReview(review.summary.id, 'accounts'), { provider, place: name, ...filter, ...(query && { q: query }) }, reviewedAccountPage, first);

  useNextRow(page.data?.accounts.map(({ account }) => account.id).join() ?? '');

  return page;
}

function Open(props: PartProps) {
  const words = text.reviews;
  const { review, place, query } = props;
  const { data, more } = useAccounts(props, { state: 'OPEN', flag: 'ANY' });
  const closed = isClosed(review);

  if (place.decided === place.accounts) return <p class="empty">{words.allDone}</p>;
  if (!data) return null;

  // Also for somebody who only reads. The number on the button is another one, because it leaves out what a person can't decide.
  const rest = leftOf(place) - data.total;

  const titleOf = (flag: Flag | null) => (flag === null ? words.ownAccount : words.flags[flag]);

  return (
    <>
      {groupsOf(data.accounts).map(({ flag, accounts }) => (
        <Section key={flag} title={titleOf(flag)} count={more ? undefined : accounts.length}>
          <ReviewAccounts reviewId={review.summary.id} place={place} accounts={accounts} label={titleOf(flag)} closed={closed} />
        </Section>
      ))}
      {more && <MoreButton count={data.total - data.accounts.length} onMore={more} />}
      {(query !== '' || rest > 0) && <Rest {...props} count={rest} />}
    </>
  );
}

/**
 * Nothing speaks against these, so they can be kept together. The button comes after the names, and says how many of them
 * have been on the screen.
 */
function Rest({ count, ...props }: PartProps & { readonly count: number }) {
  const words = text.reviews;
  const { review, place, query } = props;
  const { data, more } = useAccounts(props, { state: 'OPEN', flag: 'NONE' }, firstOf(count));
  const action = useAction();
  const shown = data?.accounts.length ?? 0;
  // A search shows only some of them, and the button keeps all.
  const mayKeep = place.plainLeft > 0 && !isClosed(review) && query === '';

  if (!data) return null;

  return (
    <Section title={words.otherAccounts} count={query === '' ? formatCount(count) : undefined}>
      {data.total === 0 && <p class="empty">{text.common.noMatch}</p>}
      <ReviewAccounts reviewId={review.summary.id} place={place} accounts={data.accounts} label={words.otherAccounts} closed={isClosed(review)} />
      {more && <MoreButton count={data.total - shown} onMore={more} />}
      {mayKeep && (
        <div class="review-rest">
          <button type="button" class="button" disabled={action.busy} onClick={() => void action.run(async () => void (await keepRest(review.summary.id, place, place.plainLeft)))}>
            {shown < data.total ? words.keepUnseen(place.plainLeft, shown) : words.keepRest(place.plainLeft)}
          </button>
          <FormFailure failure={action.failure} />
        </div>
      )}
    </Section>
  );
}

function Decided({ state, ...props }: PartProps & { readonly state: Tab }) {
  const { data, more } = useAccounts(props, { state });

  if (!data) return null;
  if (data.total === 0) return <p class="empty">{props.query ? text.common.noMatch : text.common.empty}</p>;

  return (
    <>
      <ReviewAccounts reviewId={props.review.summary.id} place={props.place} accounts={data.accounts} label={text.reviews.tabs[state]} closed={isClosed(props.review)} />
      {more && <MoreButton count={data.total - data.accounts.length} onMore={more} />}
    </>
  );
}

function MoreButton({ count, onMore }: { readonly count: number; onMore(): void }) {
  return (
    <button type="button" class="link more" onClick={onMore}>
      {text.common.showAll(count)}
    </button>
  );
}
