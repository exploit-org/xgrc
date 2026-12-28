import { API } from '../constant/api.ts';
import { accessReviewDetail, type AccountDecisionInput, type AccessReviewDetail, type ReviewedPlace } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { recordAtOnce } from './application.ts';

type Place = Pick<ReviewedPlace, 'provider' | 'place'>;

export function pathOfReview(id: string, ...parts: readonly string[]): string {
  return itemPath(API.accessReviews, id, ...parts);
}

/** One account at a time, because everybody who is flagged deserves a look. */
export function decide(id: string, { provider, place }: Place, decision: AccountDecisionInput): Promise<AccessReviewDetail> {
  return recordAtOnce('POST', pathOfReview(id, 'decisions'), accessReviewDetail, { provider, place, decisions: [decision], keepRest: null });
}

/** @param count what the person has read on the button. The server refuses another number */
export function keepRest(id: string, { provider, place }: Place, count: number): Promise<AccessReviewDetail> {
  return recordAtOnce('POST', pathOfReview(id, 'decisions'), accessReviewDetail, { provider, place, decisions: [], keepRest: count });
}
