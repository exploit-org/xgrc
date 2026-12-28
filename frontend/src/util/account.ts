import { SIGN_IN_PLACES, type Provider } from '../constant/accounts.ts';
import type { Account, PersonSummary, StrayAccount } from '../model/api.gen.ts';
import { hasWords } from './filters.ts';
import { certainFirst } from './person.ts';

type Names = Readonly<Record<Provider, string>>;

export function isOpen({ state }: Pick<Account, 'state'>): boolean {
  return state === 'ACTIVE';
}

export function isAdministrator({ accounts }: Pick<PersonSummary, 'accounts'>): boolean {
  return accounts.some((account) => isOpen(account) && account.administrator === 'YES');
}

/** Only what a place really says. Silence about the second factor is shown at the account and never hidden. */
export function lacksSecondFactor(account: Pick<Account, 'state' | 'secondFactor'>): boolean {
  return isOpen(account) && account.secondFactor === 'OFF';
}

export function closedSignIns(accounts: readonly Account[]): readonly Account[] {
  return accounts.filter((account) => !isOpen(account) && SIGN_IN_PLACES.includes(account.provider));
}

/** Names of the places, each once. Two places of one kind differ by the name of the company there. */
export function placesOf(accounts: readonly Pick<Account, 'provider' | 'place'>[], names: Names): readonly string[] {
  const isOnly = ({ provider, place }: Pick<Account, 'provider' | 'place'>) => accounts.every((other) => other.provider !== provider || other.place === place);

  return [...new Set(accounts.map((account) => (isOnly(account) ? names[account.provider] : `${names[account.provider]} (${account.place})`)))];
}

/** People whose name does not tell who is meant. */
export function sharedNames(people: readonly Pick<PersonSummary, 'name'>[]): ReadonlySet<string> {
  const seen = new Set<string>();
  const twice = new Set<string>();

  for (const { name } of people) {
    if (seen.has(name)) twice.add(name);

    seen.add(name);
  }

  return twice;
}

type Known = Pick<PersonSummary, 'name' | 'email'> & Partial<Pick<PersonSummary, 'githubName' | 'accounts'>>;

/** Every written word has to be somewhere in the name, the address, or the name of an account. */
export function matchesPerson({ name, email, githubName, accounts = [] }: Known, query: string): boolean {
  return hasWords([name, email, githubName, ...accounts.flatMap((account) => [account.login, account.email])], query);
}

export const PEOPLE_FILTERS = ['all', 'administrators', 'factor', 'left'] as const;
export type PeopleFilter = (typeof PEOPLE_FILTERS)[number];

export function isIn(person: PersonSummary, filter: PeopleFilter): boolean {
  switch (filter) {
    case 'administrators':
      return isAdministrator(person);
    case 'factor':
      return person.accounts.some(lacksSecondFactor);
    case 'left':
      return !person.active;
    default:
      return true;
  }
}

/** Who can still get in stands first, then an open question, then a weak sign-in. */
function urgencyOf(person: PersonSummary): number {
  const { attention, sameAs } = person;

  if (attention.includes('LOOKS_LEFT')) return attention.includes('LEFT_BUT_OPEN') ? 1 : 2;
  if (attention.includes('LEFT_BUT_OPEN')) return 0;
  if (attention.includes('NO_SECOND_FACTOR')) return isAdministrator(person) ? 3 : 5;

  return sameAs ? 4 : Infinity;
}

/** Two entries of one person name each other. That is one question, so only the first of them asks it. */
function withoutRepeated(people: readonly PersonSummary[]): readonly PersonSummary[] {
  const asksOnlyThat = new Set(people.filter(({ attention, sameAs }) => sameAs && attention.length === 0).map(({ id }) => id));
  const seen = new Set<string>();

  return people.filter(({ id, sameAs }) => {
    const isRepeated = asksOnlyThat.has(id) && seen.has(sameAs?.personId ?? '');

    if (asksOnlyThat.has(id)) seen.add(id);

    return !isRepeated;
  });
}

/**
 * Which of two entries goes into the other one. Whoever looks after something stays. Otherwise the entry without accounts
 * goes, because that needs no second person.
 */
export function joinDirection<P extends Pick<PersonSummary, 'looksAfter' | 'accounts'>>(own: P, other: P): { readonly from: P; readonly to: P } {
  const ownStays = own.looksAfter > 0 || (other.looksAfter === 0 && own.accounts.length > 0 && other.accounts.length === 0);

  return ownStays ? { from: other, to: own } : { from: own, to: other };
}

type PeopleParts = { readonly urgent: readonly PersonSummary[]; readonly others: readonly PersonSummary[]; readonly left: readonly PersonSummary[] };

export function partsOfPeople(people: readonly PersonSummary[]): PeopleParts {
  const byName = certainFirst(people.toSorted((a, b) => a.name.localeCompare(b.name)));
  const asked = withoutRepeated(byName.filter((person) => urgencyOf(person) !== Infinity));
  const calm = byName.filter((person) => !asked.includes(person));

  return {
    urgent: asked.toSorted((a, b) => urgencyOf(a) - urgencyOf(b)),
    others: calm.filter(({ active }) => active),
    left: calm.filter(({ active }) => !active)
  };
}

/** The more an unknown account can do, the sooner somebody has to name it. After that comes what one click answers. */
export function byDanger(a: StrayAccount, b: StrayAccount): number {
  const danger = ({ account, suggestion }: StrayAccount) => (account.administrator === 'YES' ? 2 : 0) + (suggestion ? 1 : 0);

  return danger(b) - danger(a);
}
