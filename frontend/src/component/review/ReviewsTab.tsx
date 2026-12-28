import type { ComponentChildren } from 'preact';
import { API } from '../../constant/api.ts';
import { accessReviewSummary, type AccessReviewSummary } from '../../model/api.gen.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { REVIEW_COLORS, sizeOf } from '../../util/review.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { formatDay, formatMonth } from '../../util/time.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';

const REVIEWS = array(accessReviewSummary);

/** Every review, the newest first. Only one is open at a time. */
export function ReviewsTab({ tabs }: { readonly tabs: ComponentChildren }) {
  const lead = useLead();
  const state = useResource(API.accessReviews, REVIEWS);
  const mayStart = lead && state.data?.every((review) => review.state === 'CLOSED');

  return (
    <>
      <PageTop title={text.people.title}>
        {mayStart && (
          <Link class="button button-main" to={pathOf('reviews', { id: 'new' })}>
            {text.reviews.start}
          </Link>
        )}
      </PageTop>
      {tabs}
      <Answer state={state}>{(reviews) => (reviews.length === 0 ? <p class="empty">{text.reviews.none}</p> : <Reviews reviews={reviews} />)}</Answer>
    </>
  );
}

function Reviews({ reviews }: { readonly reviews: readonly AccessReviewSummary[] }) {
  const words = text.reviews;
  const { shown, more } = useFold(reviews);

  return (
    <>
      <Lines label={words.tab}>
        {shown.map((review) => {
          const { id, startedAt, state, dueBy, closedAt } = review;

          return (
            <Line
              key={id}
              name={`review/${id}`}
              to={pathOf('reviews', { id })}
              start={<Mark color={REVIEW_COLORS[state]} />}
              title={words.title(formatMonth(startedAt))}
              detail={sizeOf(review)}
              end={closedAt ? `${words.states.CLOSED} ${formatDay(closedAt)}` : <span class={state === 'OVERDUE' ? 'problem' : undefined}>{words.until(formatDay(dueBy))}</span>}
            />
          );
        })}
      </Lines>
      {more}
    </>
  );
}
