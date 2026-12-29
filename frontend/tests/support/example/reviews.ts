import type { Account, OwnerInput } from '../../../src/model/api.gen.ts';
import { addDays, toDay } from '../../../src/util/calendar.ts';
import type { Moment } from './Book.ts';
import { DAY, type Company } from './Company.ts';
import { asPerson, PEOPLE, type PersonId } from './people.ts';
import type { StoredReviewAccount } from './ReviewBook.ts';

const EARLIER = 82;
const STARTED = 3;
const DAYS_FOR_REVIEW = 21;
const named = (person: PersonId): OwnerInput => ({ personId: person, name: PEOPLE[person].name });
const by = (person: PersonId, at: number): Moment => ({ person: asPerson(PEOPLE[person]), at });
/** Who knows the people of each place. */
const REVIEWERS: Partial<Record<Account['provider'], PersonId>> = { github: 'theo', aws: 'mira', 'directory/aws': 'mira' };
/** These came after the earlier review. */
const NEWCOMERS = ['google-yusuf-tinybarge-example', 'github-akim-design'];

/** One review that is over, and one that three people work on now. */
export function addReviews(company: Company, now: number) {
  const { reviews } = company;
  const earlier = by('dana', now - EARLIER * DAY);
  const places = (at: number) => reviews.population(at).map(({ provider, place }) => ({ provider, place, reviewer: named(REVIEWERS[provider] ?? 'dana') }));
  const others = [{ name: 'Truck map', systemId: 'map', reviewer: named('dana') }, { name: 'Partner portal', systemId: 'partner-portal', reviewer: named('theo') }];
  const first = reviews.start({ dueBy: addDays(toDay(earlier.at), DAYS_FOR_REVIEW), places: places(earlier.at), others: [] }, earlier);

  reviews.reviews.set(first, { ...reviews.find(first), places: reviews.find(first).places.map((place) => ({ ...place, accounts: place.accounts.filter(({ account }) => !NEWCOMERS.includes(account.id)) })) });

  for (const { provider, place, accounts } of reviews.find(first).places)
    for (const { account, personId, flags } of accounts) {
      // Nobody decides about themselves, so the approver takes the accounts of the lead.
      const moment = by(personId === 'dana' ? 'anna' : 'dana', now - (EARLIER - 4) * DAY);

      reviews.decide(first, { provider, place, decisions: [{ accountId: account.id, keep: !flags.includes('LEFT'), reason: flags.length > 0 ? 'Still needed for the work' : null }], keepRest: null }, moment);
    }

  reviews.reviews.set(first, { ...reviews.find(first), closed: { by: asPerson(PEOPLE.dana), at: new Date(now - (EARLIER - 5) * DAY).toISOString() } });

  reviews.start({ dueBy: addDays(toDay(now), DAYS_FOR_REVIEW - STARTED), places: places(now), others }, by('dana', now - STARTED * DAY));

}

const MANY = 5_000;
const EVERY = { administrator: 97, idle: 61, unknown: 211 };

/** Five thousand accounts in one place, most of them without anything to say about them. */
export function startLargeReview(company: Company, now: number) {
  const { reviews } = company;
  const id = reviews.start({ dueBy: addDays(toDay(now), DAYS_FOR_REVIEW), places: reviews.population(now).map(({ provider, place }) => ({ provider, place, reviewer: named('dana') })), others: company.systems.all().slice(0, 30).map(({ id: systemId, state }) => ({ name: state.name, systemId, reviewer: named('dana') })) }, by('dana', now - DAY));
  const review = reviews.find(id);
  const accounts = Array.from({ length: MANY }, (_, number) => partner(number, now));

  reviews.reviews.set(id, { ...review, places: [...review.places, { provider: 'directory/keycloak', place: 'partners', reviewer: { personId: 'dana', subject: null, name: PEOPLE.dana.name }, accounts, decisions: new Map() }] });
}

function partner(number: number, now: number): StoredReviewAccount {
  const login = `partner.${number}@example.com`;
  const daysAgo = number % EVERY.idle === 0 ? 130 : number % 40;
  const isKnown = number % EVERY.unknown !== 0;
  const administrator = number % EVERY.administrator === 0;
  const account: Account = { id: `partner-${number}`, provider: 'directory/keycloak', product: 'Keycloak', place: 'partners', name: '', login, email: login, kind: 'GUEST', state: 'ACTIVE', administrator: administrator ? 'YES' : 'NO', secondFactor: 'ON', createdAt: null, lastSignInAt: new Date(now - daysAgo * DAY).toISOString(), joined: isKnown ? 'FIRST' : 'NOT_JOINED', joinedBy: null };
  const flags = [!isKnown && ('NO_PERSON' as const), administrator && ('ADMINISTRATOR' as const), daysAgo > 90 && ('IDLE' as const)].filter((flag) => flag !== false);

  return { account, personId: isKnown ? `partner-${number}` : null, personName: isKnown ? `Partner ${number}` : null, flags };
}
