import type { AccessReviewDetail, AccessReviewSummary, CurrentUser, Owner, ReviewedAccount, ReviewedPlace, ReviewPlaceReference } from '../model/api.gen.ts';
import type { Filters } from '../model/route.ts';
import { text } from '../text/text.ts';
import type { SquareColor } from './square.ts';

export type Flag = ReviewedAccount['flags'][number];

/** The most dangerous first. An account with several of them stands under the first one only. */
export const FLAGS: readonly Flag[] = ['LEFT', 'NO_PERSON', 'ADMINISTRATOR', 'IDLE', 'NEW'];
export const REVIEW_COLORS: Readonly<Record<AccessReviewSummary['state'], SquareColor>> = { OPEN: 'wait', OVERDUE: 'bad', CLOSED: 'ok' };

/** As many as a person reads before the button that keeps all of them. */
const FIRST_OF_REST = 25;
const LAST_FEW = 5;

/** How many of the unflagged accounts stand on the page at once. Nobody has to ask for the last few. */
export function firstOf(count: number): number {
  return count > FIRST_OF_REST + LAST_FEW ? FIRST_OF_REST : FIRST_OF_REST + LAST_FEW;
}

/** The name of a place in an address. */
export function keyOfPlace({ provider, place }: Pick<ReviewedPlace, 'provider' | 'place'>): string {
  return `${provider}/${place}`;
}

/** One part of a review in the address: a place that a source reads, or the number of one that nobody reads. */
export function filtersOfPart({ provider, place, number }: ReviewPlaceReference): Filters {
  if (provider !== null && place !== null) return { place: keyOfPlace({ provider, place }) };

  return number === null ? {} : { other: String(number) };
}

export function leftOf({ accounts, decided }: Pick<ReviewedPlace, 'accounts' | 'decided'>): number {
  return accounts - decided;
}

/** Without a flag it is the own account of whoever looks. Somebody else has to decide about it. */
export type FlagGroup = { readonly flag: Flag | null; readonly accounts: readonly ReviewedAccount[] };

export function groupsOf(accounts: readonly ReviewedAccount[]): readonly FlagGroup[] {
  const worstOf = ({ flags }: ReviewedAccount) => FLAGS.find((flag) => flags.includes(flag)) ?? null;

  return [...FLAGS, null].map((flag) => ({ flag, accounts: accounts.filter((account) => worstOf(account) === flag) })).filter((group) => group.accounts.length > 0);
}

/** Own parts first, and of each the unfinished ones. */
export function partsOf<T>(items: readonly T[], isMine: (item: T) => boolean, isDone: (item: T) => boolean): { readonly mine: readonly T[]; readonly others: readonly T[] } {
  const sorted = items.toSorted((a, b) => Number(isDone(a)) - Number(isDone(b)));

  return { mine: sorted.filter(isMine), others: sorted.filter((item) => !isMine(item)) };
}

/** A part of a review needs no consent, so the person counts even before they have signed in or accepted anything. */
export function isReviewer(reviewer: Owner, { subject, personId }: Pick<CurrentUser, 'subject' | 'personId'>): boolean {
  return reviewer.personId === null ? reviewer.subject === subject : reviewer.personId === personId;
}

export function isClosed({ summary }: AccessReviewDetail): boolean {
  return summary.state === 'CLOSED';
}

/** How far a review is, or how big it was. A company without connected accounts still has systems to check. */
export function sizeOf({ state, accounts, decided, others, othersDone }: AccessReviewSummary): string {
  const words = text.reviews;
  const isDone = state === 'CLOSED';
  const parts = [
    { all: accounts, shown: isDone ? words.accounts(accounts) : words.progress(decided, accounts) },
    { all: others, shown: isDone ? words.othersCount(others) : words.othersProgress(othersDone, others) }
  ];

  return parts
    .filter(({ all }) => all > 0)
    .map(({ shown }) => shown)
    .join(', ');
}
