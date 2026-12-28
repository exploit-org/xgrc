import { accessReviewDetail, type AccessReviewDetail, type ReviewedPlace } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { recordAtOnce } from '../../service/application.ts';
import { pathOfReview } from '../../service/reviews.ts';
import { useOffice, useUser } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { isClosed, isReviewer, keyOfPlace, leftOf, partsOf, REVIEW_COLORS, sizeOf } from '../../util/review.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay, formatMonth } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { NameLinks } from '../common/NameLinks.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { Share } from '../common/Share.tsx';
import { Mark, State } from '../common/Square.tsx';
import { FormFailure } from '../form/Form.tsx';
import { Others } from '../review/Others.tsx';
import { PlaceView } from '../review/PlaceView.tsx';
import { Removals } from '../review/Removals.tsx';
import { MissingPage } from './MissingPage.tsx';

export function ReviewPage({ id, route }: { readonly id: string; readonly route: Route }) {
  const wanted = route.filters['place'];

  return (
    <Answer state={useResource(pathOfReview(id), accessReviewDetail)}>
      {(review) => {
        if (!wanted) return <Review review={review} other={Number(route.filters['other'])} />;

        const place = review.places.find((item) => keyOfPlace(item) === wanted);

        return place ? <PlaceView review={review} place={place} route={route} /> : <MissingPage />;
      }}
    </Answer>
  );
}

/** Own parts first. Whoever runs security sees below how far the others are. @param other the part whose form is open already */
function Review({ review, other }: { readonly review: AccessReviewDetail; readonly other: number }) {
  const words = text.reviews;
  const user = useUser();
  const office = useOffice();
  const { summary } = review;
  const closed = isClosed(review);
  const places = partsOf(review.places, ({ reviewer }) => isReviewer(reviewer, user), (place) => leftOf(place) === 0);
  const others = partsOf(review.others, ({ reviewer }) => isReviewer(reviewer, user), ({ doneAt }) => doneAt !== null);
  const parts = [
    { key: 'mine', title: words.mine, places: places.mine, others: others.mine },
    { key: 'others', title: places.mine.length + others.mine.length > 0 ? words.otherParts : words.everybody, places: places.others, others: others.others }
  ];

  return (
    <>
      <PageTop
        title={words.title(formatMonth(summary.startedAt))}
        crumbs={[office ? [words.tab, pathOf('people', { tab: 'reviews' })] : [text.nav.work, pathOf('home')]]}
        here={words.crumb}
        lead={
          <span class="incident-lead">
            <State color={REVIEW_COLORS[summary.state]}>
              <b>{words.states[summary.state]}</b>
            </State>
            <span class="dim">
              {summary.closedAt && summary.closedBy ? words.closedBy(summary.closedBy.name, formatDay(summary.closedAt)) : `${sizeOf(summary)}, ${words.until(formatDay(summary.dueBy))}`}
            </span>
          </span>
        }
      />
      {!closed && review.mayClose && <Closing review={review} />}
      {summary.notCovered.length > 0 && (
        <p class="open-question after-lines">
          {words.notCovered}: <NameLinks page="systems" items={summary.notCovered} most={6} />
        </p>
      )}
      {parts
        .filter((part) => part.places.length + part.others.length > 0)
        .map((part) => (
          <Section key={part.key} title={part.title}>
            <Places reviewId={summary.id} places={part.places} />
            {part.others.length > 0 && (
              <>
                {part.places.length > 0 && <h3 class="group-title">{words.others}</h3>}
                <Others review={review} others={part.others} closed={closed} wanted={other} />
              </>
            )}
          </Section>
        ))}
      {summary.toRemove > 0 && <Removals reviewId={summary.id} count={summary.toRemove} done={summary.removed} />}
    </>
  );
}

function Places({ reviewId, places }: { readonly reviewId: string; readonly places: readonly ReviewedPlace[] }) {
  const words = text.reviews;

  return (
    <Lines label={words.places} class="lines review-places">
      {places.map((place) => {
        const left = leftOf(place);

        return (
          <Line
            key={keyOfPlace(place)}
            name={`place/${keyOfPlace(place)}`}
            to={pathOf('reviews', { id: reviewId, filters: { place: keyOfPlace(place) } })}
            start={<Mark color={left === 0 ? 'ok' : 'wait'} />}
            title={
              <>
                {text.people.providers[place.provider]} <span class="dim">{place.place}</span>
              </>
            }
            detail={left === 0 ? words.done : [words.left(left), place.flaggedLeft > 0 && words.flagged(place.flaggedLeft), place.unknownRights > 0 && words.unknownRights(place.unknownRights)].filter(Boolean).join(', ')}
            end={
              <>
                {left > 0 && <Share value={place.decided} max={place.accounts} label={words.progress(place.decided, place.accounts)} />}
                <OwnerPicture owner={place.reviewer} asked={false} />
              </>
            }
          />
        );
      })}
    </Lines>
  );
}

function Closing({ review: { summary, missingToClose } }: { readonly review: AccessReviewDetail }) {
  const words = text.reviews;
  const action = useAction();

  if (missingToClose.length > 0) return null;

  return (
    <Box tone="ask">
      <p>
        <b>{words.allDone}</b>
      </p>
      <button type="button" class="button button-main" disabled={action.busy} onClick={() => void action.run(async () => void (await recordAtOnce('POST', pathOfReview(summary.id, 'closing'), accessReviewDetail, {})))}>
        {words.close}
      </button>
      <FormFailure failure={action.failure} />
    </Box>
  );
}
