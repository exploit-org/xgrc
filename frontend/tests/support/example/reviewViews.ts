import type { AccountRemoval, AccessReviewDetail, AccessReviewDraft, AccessReviewSummary, MyWork, Owner, ReviewedAccount, ReviewedAccountPage } from '../../../src/model/api.gen.ts';
import { addDays, isOver, toDay } from '../../../src/util/calendar.ts';
import { FLAGS } from '../../../src/util/review.ts';
import { isReader, type ExamplePerson } from './people.ts';
import type { StoredReview, StoredReviewPlace } from './ReviewBook.ts';
import type { States } from './states.ts';

const DAY = 86_400_000;
/** The accounts of AWS and GitHub are those of this system. */
const PLATFORM = 'platform';
const DAYS_TO_REMOVE = 7;
const DAYS_FOR_REVIEW = 21;
const PLACE_NAMES = { GOOGLE: 'Google Workspace', GITHUB: 'GitHub', GITLAB: 'GitLab', AWS: 'AWS', GOOGLE_CLOUD: 'Google Cloud', ORACLE_CLOUD: 'Oracle Cloud', AWS_IDENTITY_CENTER: 'AWS Identity Center', KEYCLOAK: 'Keycloak', ENTRA: 'Microsoft Entra' };

/** What the pages of a review show. */
export class ReviewViews {
  private readonly states: States;
  private readonly person: ExamplePerson;

  constructor(states: States, person: ExamplePerson) {
    this.states = states;
    this.person = person;
  }

  private get book() {
    return this.states.company.reviews;
  }

  private all(): readonly StoredReview[] {
    return [...this.book.reviews.values()].toReversed();
  }

  list(): readonly AccessReviewSummary[] {
    return this.all().map((review) => this.summary(review));
  }

  private summary({ id, startedAt, startedBy, dueBy, places, others, closed }: StoredReview): AccessReviewSummary {
    const decisions = places.flatMap((place) => [...place.decisions.values()]);
    const removals = this.removalsOf(places);

    return {
      id,
      startedAt,
      startedBy,
      dueBy,
      state: closed ? 'CLOSED' : isOver(dueBy, this.states.now) ? 'OVERDUE' : 'OPEN',
      accounts: places.reduce((sum, { accounts }) => sum + accounts.length, 0),
      decided: decisions.length,
      others: others.length,
      othersDone: others.filter(({ doneAt }) => doneAt !== null).length,
      notCovered: this.notCovered({ places, others }),
      closedAt: closed?.at ?? null,
      closedBy: closed?.by ?? null,
      toRemove: removals.length,
      removed: removals.filter(({ state }) => state === 'REMOVED').length
    };
  }

  draft(): AccessReviewDraft {
    const { systems, book, tasks, people } = this.states.company;
    const lead: Owner = { personId: this.person.id, subject: this.person.subject, name: this.person.name };
    const { places } = book.all(() => null);

    return {
      places: this.book.population(this.states.now).map(({ provider, place, accounts }) => {
        const { readAt } = places.find((item) => item.provider === provider)!;

        return { provider, place, readAt, ...this.aboutPlace(provider, accounts), accounts: accounts.length, flagged: accounts.filter(({ flags }) => flags.length > 0).length, reviewer: lead };
      }),
      others: systems.all().filter(({ id, state }) => !state.closed && state.audited && id !== PLATFORM).map(({ id, state }) => ({ name: state.name, systemId: id, reviewer: people.get(state.owner.personId ?? '')?.active === false ? lead : state.owner })),
      unreadSources: [],
      dueBy: addDays(toDay(this.states.now), DAYS_FOR_REVIEW),
      taskId: tasks.has('access-review') ? 'access-review' : null,
      openReviewId: this.all().find(({ closed }) => closed === null)?.id ?? null
    };
  }

  /** Systems of the audit that the start of the review left out. */
  private notCovered({ places, others }: Pick<StoredReview, 'places' | 'others'>): AccessReviewSummary['notCovered'] {
    const covered = [...others.map(({ systemId }) => systemId), ...places.flatMap(({ provider, accounts }) => this.aboutPlace(provider, accounts).systems.map(({ id }) => id))];

    return this.states.company.systems.all().filter(({ id, state }) => !state.closed && state.audited && !covered.includes(id)).map(({ id, state }) => ({ id, name: state.name }));
  }

  private aboutPlace(provider: StoredReviewPlace['provider'], accounts: StoredReviewPlace['accounts']) {
    const { systems } = this.states.company;
    const own = provider === 'AWS' || provider === 'GITHUB' ? systems.all().filter(({ id }) => id === PLATFORM).map(({ id, state }) => ({ id, name: state.name })) : [];

    return { unknownRights: accounts.filter(({ account }) => account.administrator === 'UNKNOWN').length, systems: own };
  }

  isMine({ reviewer }: { readonly reviewer: Owner }): boolean {
    return reviewer.personId === null ? reviewer.subject === this.person.subject : reviewer.personId === this.person.id;
  }

  detail(id: string): AccessReviewDetail {
    const review = this.book.find(id);
    const lead = this.person.roles.includes('LEAD');
    const sees = isReader(this.person) ? () => true : (item: { readonly reviewer: Owner }) => this.isMine(item);
    const places = review.places.filter(sees).map((place) => this.place(place, lead));
    const summary = this.summary(review);
    const missing = [summary.decided < summary.accounts && ('ACCOUNTS' as const), summary.othersDone < summary.others && ('OTHERS' as const)].filter((code) => code !== false);

    return {
      summary,
      limited: !isReader(this.person),
      places,
      others: review.others.filter(sees).map(({ result, proofs, ...other }) => ({ ...other, result: this.states.company.contents.text(result), proofs: proofs.map((proof) => this.states.company.contents.proof(proof)), mayDo: lead || this.isMine(other) })),
      missingToClose: missing,
      mayClose: lead
    };
  }

  private place(place: StoredReviewPlace, lead: boolean): AccessReviewDetail['places'][number] {
    const { provider, place: name, reviewer, accounts, decisions } = place;
    const open = accounts.filter(({ account }) => !decisions.has(account.id));
    const answers = [...decisions.values()];

    return {
      provider,
      place: name,
      readAt: this.book.startOf(place),
      ...this.aboutPlace(provider, accounts),
      reviewer,
      accounts: accounts.length,
      decided: decisions.size,
      kept: answers.filter(({ keep }) => keep).length,
      removed: answers.filter(({ keep }) => !keep).length,
      flaggedLeft: open.filter(({ flags }) => flags.length > 0).length,
      plainLeft: lead || this.isMine(place) ? open.filter((item) => this.book.isPlain(item, place, this.person.subject)).length : 0,
      mayDecide: lead || this.isMine(place) || this.ofReviewer(place).length > 0
    };
  }

  /** Accounts of the reviewer, which somebody else has to look at. An approver does it. */
  private ofReviewer({ accounts, decisions, reviewer }: StoredReviewPlace) {
    if (!this.person.roles.includes('APPROVER') || this.isMine({ reviewer })) return [];

    return accounts.filter(({ account, personId }) => personId === reviewer.personId && !decisions.has(account.id));
  }

  /** Whoever may decide about an account of the signed-in person. */
  private others(): readonly string[] {
    return [...this.states.company.people.values()].filter(({ id, active, roles }) => active && id !== this.person.id && roles.some((role) => role === 'LEAD' || role === 'APPROVER')).map(({ name }) => name);
  }

  accounts(id: string, query: URLSearchParams): ReviewedAccountPage {
    const place = this.book.find(id).places.find((item) => item.provider === query.get('provider') && item.place === query.get('place'))!;
    const words = (query.get('q') ?? '').toLowerCase();
    const [state, flag] = [query.get('state'), query.get('flag')];
    const mayDecideAll = this.person.roles.includes('LEAD') || this.isMine(place);
    const ofReviewer = this.ofReviewer(place).map(({ account }) => account.id);
    const { people, contents } = this.states.company;
    const found = place.accounts.filter(({ account, personId, personName, flags }) => {
      const decision = place.decisions.get(account.id);
      const now = decision ? (decision.keep ? 'KEPT' : 'REMOVED') : 'OPEN';
      const isOwn = personId !== null && people.get(personId)?.subject === this.person.subject;
      // An own account needs somebody else, so it stands with those that need a look.
      const isPlain = flags.length === 0 && !isOwn;

      return (!state || now === state) && (flag === null || (flag === 'NONE' ? isPlain : !isPlain)) && `${personName ?? ''} ${account.login} ${account.name}`.toLowerCase().includes(words);
    });
    const rank = (flags: ReviewedAccount['flags']) => (flags.length === 0 ? FLAGS.length : Math.min(...flags.map((item) => FLAGS.indexOf(item))));
    const first = Number(query.get('offset') ?? 0);

    return {
      total: found.length,
      accounts: found
        .toSorted((a, b) => rank(a.flags) - rank(b.flags))
        .slice(first, first + Number(query.get('limit') ?? 100))
        .map(({ account, personId, personName, flags }) => {
          const decision = place.decisions.get(account.id) ?? null;
          const own = personId !== null && people.get(personId)?.subject === this.person.subject;

          return { account, person: personId && personName ? { id: personId, name: personName } : null, flags, own, deciders: own ? this.others() : [], mayDecide: (mayDecideAll || ofReviewer.includes(account.id)) && !own, decision: decision && { ...decision, reason: contents.text(decision.reason) } };
        })
    };
  }

  removals(id: string): readonly AccountRemoval[] {
    const { places } = this.book.find(id);

    return this.removalsOf(isReader(this.person) ? places : places.filter((place) => this.isMine(place)));
  }

  private removalsOf(places: readonly StoredReviewPlace[]): readonly AccountRemoval[] {
    const { book } = this.states.company;

    return places.flatMap(({ accounts, decisions }) =>
      accounts.flatMap(({ account, personId, personName }): readonly AccountRemoval[] => {
        const decision = decisions.get(account.id);

        if (!decision || decision.keep) return [];

        const isGone = (book.accounts.get(account.id)?.state ?? 'ACTIVE') !== 'ACTIVE';
        const isLate = this.states.now - Date.parse(decision.decidedAt) > DAYS_TO_REMOVE * DAY;

        return [{ account, person: personId && personName ? { id: personId, name: personName } : null, decidedBy: decision.decidedBy, decidedAt: decision.decidedAt, state: isGone ? 'REMOVED' : isLate ? 'LATE' : 'WAITING', removedAt: isGone ? new Date(Date.parse(decision.decidedAt) + 2 * DAY).toISOString() : null, dueBy: new Date(Date.parse(decision.decidedAt) + DAYS_TO_REMOVE * DAY).toISOString() }];
      })
    );
  }

  work(): MyWork['reviews'] {
    const open = this.all().find(({ closed }) => closed === null);

    if (!open) return [];

    const places = open.places
      .filter((place) => this.isMine(place) && place.decisions.size < place.accounts.length)
      .map((place) => {
        const { provider, place: name, accounts, decided, flaggedLeft } = this.place(place, false);

        return { reviewId: open.id, provider, place: name, number: null, name: `${PLACE_NAMES[provider]}, ${name}`, left: accounts - decided, flagged: flaggedLeft, dueBy: open.dueBy };
      });
    const others = open.others.filter((other) => this.isMine(other) && other.doneAt === null).map(({ number, name }) => ({ reviewId: open.id, provider: null, place: null, number, name, left: 1, flagged: 0, dueBy: open.dueBy }));

    // Only as many as the approver has to answer, and not the whole place.
    const ofReviewers = open.places
      .map((place) => ({ place, left: this.ofReviewer(place).length }))
      .filter(({ left }) => left > 0)
      .map(({ place: { provider, place }, left }) => ({ reviewId: open.id, provider, place, number: null, name: `${PLACE_NAMES[provider]}, ${place}`, left, flagged: left, dueBy: open.dueBy }));

    return [...places, ...others, ...ofReviewers];
  }
}
