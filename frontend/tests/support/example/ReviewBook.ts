import type { AccountDecisions, Account, NewAccessReview, Owner, Person, ProofInput, ReviewedAccount, OtherAccessInput } from '../../../src/model/api.gen.ts';
import { snapshotOf, type Moment } from './Book.ts';
import type { Company } from './Company.ts';
import { Rejection, requireRule } from './rejection.ts';

type Flag = ReviewedAccount['flags'][number];
type Provider = Account['provider'];
export type StoredReviewAccount = { readonly account: Account; readonly personId: string | null; readonly personName: string | null; readonly flags: readonly Flag[] };
export type StoredAccess = { readonly keep: boolean; readonly reason: string | null; readonly decidedBy: Person; readonly decidedAt: string };
export type StoredReviewPlace = { readonly provider: Provider; readonly place: string; readonly reviewer: Owner; readonly accounts: readonly StoredReviewAccount[]; readonly decisions: ReadonlyMap<string, StoredAccess> };
export type StoredOther = { readonly number: number; readonly name: string; readonly systemId: string | null; readonly reviewer: Owner; readonly result: string | null; readonly proofs: readonly ProofInput[]; readonly doneBy: Person | null; readonly doneAt: string | null };
export type StoredReview = { readonly id: string; readonly revision: number; readonly startedBy: Person; readonly startedAt: string; readonly dueBy: string; readonly places: readonly StoredReviewPlace[]; readonly others: readonly StoredOther[]; readonly closed: { readonly by: Person; readonly at: string } | null };

const DAY = 86_400_000;
const IDLE_DAYS = 90;
const TASK = 'access-review';

/** Reviews of access. The list of accounts stays as it was at the start. */
export class ReviewBook {
  readonly reviews = new Map<string, StoredReview>();
  private readonly company: Company;

  constructor(company: Company) {
    this.company = company;
  }

  snapshot(): () => void {
    return snapshotOf(this.reviews);
  }

  /** What a review would freeze now, by place. */
  population(now: number): readonly Omit<StoredReviewPlace, 'reviewer' | 'decisions'>[] {
    const { book, people } = this.company;
    const known = new Set([...this.reviews.values()].flatMap(({ places }) => places.flatMap(({ accounts }) => accounts.map(({ account }) => account.id))));
    const places = book.all(() => null).places;

    return places.map(({ provider, place }) => ({
      provider,
      place,
      accounts: [...book.accounts.values()]
        .filter((account) => account.provider === provider && (account.state ?? 'ACTIVE') === 'ACTIVE')
        .map((stored) => {
          const account = book.view(stored);
          const person = stored.personId ? people.get(stored.personId) : undefined;
          const idle = account.lastSignInAt !== null && now - Date.parse(account.lastSignInAt) > IDLE_DAYS * DAY;
          const flags: readonly (readonly [Flag, boolean])[] = [['LEFT', person?.active === false], ['NO_PERSON', !person && stored.purpose === null], ['ADMINISTRATOR', account.administrator === 'YES'], ['IDLE', idle], ['NEW', this.reviews.size > 0 && !known.has(account.id)]];

          return { account, personId: person?.id ?? null, personName: person?.name ?? null, flags: flags.filter(([, holds]) => holds).map(([flag]) => flag) };
        })
    }));
  }

  start({ dueBy, places, others }: NewAccessReview, moment: Moment): string {
    const id = `review-${this.reviews.size + 1}`;
    const all = this.population(moment.at);
    const owner = (reviewer: NewAccessReview['places'][number]['reviewer']) => this.company.owner(reviewer, null, moment.person.subject);

    requireRule([...this.reviews.values()].every(({ closed }) => closed !== null), 'Another review is still open');
    this.reviews.set(id, {
      id,
      revision: 1,
      startedBy: moment.person,
      startedAt: timeOf(moment),
      dueBy,
      places: places.map(({ provider, place, reviewer }) => ({ provider, place, reviewer: owner(reviewer), accounts: all.find((item) => item.provider === provider && item.place === place)?.accounts ?? [], decisions: new Map() })),
      others: others.map(({ name, systemId, reviewer }, index) => ({ number: index + 1, name, systemId, reviewer: owner(reviewer), result: null, proofs: [], doneBy: null, doneAt: null })),
      closed: null
    });

    return id;
  }

  decide(id: string, { provider, place, decisions, keepRest }: AccountDecisions, moment: Moment) {
    const review = this.find(id);
    const own = review.places.find((item) => item.provider === provider && item.place === place);

    if (!own) throw new Rejection(404, 'PLACE_NOT_FOUND', 'There is no such place in the review');

    const next = new Map(own.decisions);
    const write = (accountId: string, keep: boolean, reason: string | null) => {
      const item = own.accounts.find(({ account }) => account.id === accountId);

      requireRule(item !== undefined, 'This account is not in the review');
      requireRule(!keep || (item!.flags.length === 0 && next.get(accountId)?.keep !== false) || (reason ?? '').trim() !== '', 'Say why this account is still needed');
      requireRule(item!.personId === null || this.company.people.get(item!.personId)?.subject !== moment.person.subject, 'Nobody decides about their own account');
      next.set(accountId, { keep, reason, decidedBy: moment.person, decidedAt: timeOf(moment) });
    };

    decisions.forEach(({ accountId, keep, reason }) => write(accountId, keep, reason));

    if (keepRest !== null) {
      const rest = own.accounts.filter((item) => this.isPlain(item, own, moment.person.subject));

      if (rest.length !== keepRest) throw new Rejection(409, 'REVIEW_CHANGED', 'The list has changed');

      rest.forEach(({ account }) => next.set(account.id, { keep: true, reason: null, decidedBy: moment.person, decidedAt: timeOf(moment) }));
    }

    this.save(review, { places: review.places.map((item) => (item === own ? { ...own, decisions: next } : item)) });
  }

  /** The accounts are as they were at the start. */
  startOf(place: StoredReviewPlace): string {
    return [...this.reviews.values()].find(({ places }) => places.includes(place))!.startedAt;
  }

  /** Nothing speaks against it, nobody has decided yet, and it isn't the account of the person who asks. */
  isPlain({ account, flags, personId }: StoredReviewAccount, { decisions }: StoredReviewPlace, subject: string): boolean {
    const isOwn = personId !== null && this.company.people.get(personId)?.subject === subject;

    return flags.length === 0 && !decisions.has(account.id) && !isOwn;
  }

  finishOther(id: string, number: number, { result, proofs }: OtherAccessInput, moment: Moment) {
    const review = this.find(id);

    this.company.contents.use(proofs);
    this.save(review, { others: review.others.map((item) => (item.number === number ? { ...item, result, proofs, doneBy: moment.person, doneAt: timeOf(moment) } : item)) });
  }

  close(id: string, moment: Moment) {
    const review = this.find(id);
    const isDone = review.places.every(({ accounts, decisions }) => decisions.size === accounts.length) && review.others.every(({ doneAt }) => doneAt !== null);

    if (!isDone) throw new Rejection(409, 'REVIEW_INCOMPLETE', 'Something is still open');

    this.save(review, { closed: { by: moment.person, at: timeOf(moment) } });

    const task = this.company.tasks.get(TASK);

    if (task) this.company.completeTask(TASK, { revision: task.revision, result: `Access review with ${review.places.reduce((sum, { accounts }) => sum + accounts.length, 0)} accounts`, proofs: [{ location: `/reviews/${id}`, fileHash: null }], nextBy: null, checkOn: null, restores: [] }, moment);
  }

  find(id: string): StoredReview {
    const review = this.reviews.get(id);

    if (!review) throw new Rejection(404, 'REVIEW_NOT_FOUND', 'There is no such review');

    return review;
  }

  private save(review: StoredReview, change: Partial<StoredReview>) {
    this.reviews.set(review.id, { ...review, ...change, revision: review.revision + 1 });
  }
}

function timeOf({ at }: Moment): string {
  return new Date(at).toISOString();
}
