import { productOf } from './products.ts';
import type { Account, AccountAssignment, Accounts, JoinedBy, Owner, PersonChange, PersonSuggestion, PersonSummary } from '../../../src/model/api.gen.ts';
import { toDay } from '../../../src/util/calendar.ts';
import { snapshotOf, type Moment } from './Book.ts';
import type { StoredPerson } from './Company.ts';
import { PEOPLE, type ExamplePerson } from './people.ts';
import { Rejection, requireRule } from './rejection.ts';
import { ACCOUNTS, PLACES, STAFF, type AccountData } from './staff.ts';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const ERASED_NAME = '#957b519c';

export type StoredAccount = Omit<AccountData, 'purpose' | 'responsible' | 'joined'> & {
  readonly joined: Account['joined'];
  readonly joinedBy: JoinedBy | null;
  readonly purpose: string | null;
  readonly responsibleId: string | null;
};
type Provider = Account['provider'];
type Attention = PersonSummary['attention'][number];
type WithoutWaiting<T> = Omit<T, 'waiting'>;
type Found = { readonly strays: readonly WithoutWaiting<Accounts['strays'][number]>[]; readonly shared: readonly WithoutWaiting<Accounts['shared'][number]>[]; readonly places: Accounts['places'] };

/** Accounts of all places, and whose they are. */
export class PeopleBook {
  readonly accounts = new Map<string, StoredAccount>();
  /** Closed accounts of people who still work here. */
  readonly explained = new Map<string, readonly string[]>();
  /** Pairs of people who only look like one. */
  private readonly apart = new Map<string, true>();
  private readonly places = new Map<Provider, { readonly sourceId: string; readonly hoursAgo: number }>();
  private readonly people: Map<string, StoredPerson>;
  private readonly now: number;

  constructor(people: Map<string, StoredPerson>, now: number) {
    this.people = people;
    this.now = now;
  }

  fill(joinedBy: string) {
    PLACES.forEach(({ provider, sourceId, hoursAgo }) => this.places.set(provider, { sourceId, hoursAgo }));

    for (const { responsible = null, purpose = null, joined = 'FIRST', ...account } of ACCOUNTS)
      this.accounts.set(account.id, { ...account, joined, purpose, responsibleId: responsible, joinedBy: joined === 'BY_PERSON' ? { name: joinedBy, at: this.time(60 * DAY) } : null });
  }

  /** A new place brings its people. Nobody has joined anything there yet. */
  readPlace(provider: Provider, sourceId: string) {
    this.places.set(provider, { sourceId, hoursAgo: 0 });

    for (const { purpose: _purpose, responsible: _responsible, joined = 'FIRST', ...account } of ACCOUNTS.filter((item) => item.provider === provider && !this.accounts.has(item.id))) {
      const personId = joined === 'BY_PERSON' ? null : account.personId;

      if (personId && !this.people.has(personId)) this.meet(personId);

      this.accounts.set(account.id, { ...account, personId, joined: personId ? joined : 'NOT_JOINED', joinedBy: null, purpose: null, responsibleId: null });
    }
  }

  private meet(id: string) {
    const { name, email } = [...Object.values<ExamplePerson>(PEOPLE), ...STAFF].find((person) => person.id === id)!;

    this.people.set(id, { id, name, email, roles: [], subject: null, active: true, leftOn: null, erased: false, engineer: false, githubName: null });
  }

  snapshot(): () => void {
    const undo = [this.accounts, this.explained, this.places, this.apart].map((map) => snapshotOf(map as Map<unknown, unknown>));

    return () => undo.forEach((back) => back());
  }

  change(id: string, { reason: _reason, ...change }: PersonChange) {
    const person = this.person(id);

    requireRule(change.leftOn === null || change.leftOn <= toDay(this.now), 'leftOn is in the future');
    this.people.set(id, { ...person, ...change, active: change.leftOn === null });
  }

  assign(id: string, { personId, purpose, responsibleId }: AccountAssignment, { person: { name }, at }: Moment) {
    const account = this.account(id);

    requireRule(personId === null || purpose === null, 'An account belongs to a person or has a purpose');
    requireRule((purpose === null) === (responsibleId === null), 'Somebody has to answer for the account');

    requireRule(responsibleId === null || this.person(responsibleId).active, 'Whoever answers for the account has to work here');

    if (personId) this.person(personId);
    if (account.personId && account.joined === 'BY_NUMBER') throw new Rejection(409, 'ACCOUNT_JOINED_BY_NUMBER', 'Join the two people instead');

    this.accounts.set(id, {
      ...account,
      personId,
      purpose: purpose?.trim() || null,
      responsibleId,
      joined: personId ? 'BY_PERSON' : 'NOT_JOINED',
      joinedBy: personId ? { name, at: new Date(at).toISOString() } : null
    });
  }

  join(id: string, into: string, { person: { name }, at }: Moment) {
    this.person(into);
    this.accountsOf(id).forEach((account) => this.accounts.set(account.id, { ...account, personId: into, joined: 'BY_PERSON', joinedBy: { name, at: new Date(at).toISOString() } }));
    this.people.delete(id);
  }

  erase(id: string) {
    const person = this.person(id);

    if (person.active || person.erased) throw new Rejection(409, 'PERSON_NOT_LEFT', 'Only somebody who left can be forgotten');

    this.people.set(id, { ...person, name: ERASED_NAME, email: null, githubName: null, erased: true });
    this.accountsOf(id).forEach((account) => this.accounts.set(account.id, { ...account, login: '', name: '', email: '' }));
  }

  stay(id: string) {
    const closed = this.closedOf(id);

    if (closed.length === 0) throw new Rejection(409, 'PERSON_HAS_NO_CLOSED_ACCOUNT', 'No account of this person is closed');

    this.explained.set(id, closed.map((account) => account.id));
  }

  tellApart(id: string, other: string) {
    this.person(other);
    this.apart.set(pairOf(id, other), true);
  }

  accountsOf(personId: string): readonly StoredAccount[] {
    return [...this.accounts.values()].filter((account) => account.personId === personId);
  }

  view({ id, provider, login, name = '', email = '', kind = 'PERSON', state = 'ACTIVE', administrator = 'NO', secondFactor = 'UNKNOWN', signedInDaysAgo = null, joined, joinedBy }: StoredAccount): Account {
    const { place } = PLACES.find((item) => item.provider === provider)!;

    return { id, provider, product: productOf(provider), place, name, login, email, kind, state, administrator, secondFactor, createdAt: this.time(200 * DAY), lastSignInAt: signedInDaysAgo === null ? null : this.time(signedInDaysAgo * DAY + 2 * HOUR), joined, joinedBy };
  }

  attentionTo({ id, active }: StoredPerson): readonly Attention[] {
    const open = this.accountsOf(id).filter(isOpen);
    const looksLeft = active && this.closedOf(id).some((account) => !(this.explained.get(id) ?? []).includes(account.id));
    const isGone = !active || looksLeft;

    return [
      ...(isGone && open.length > 0 ? ['LEFT_BUT_OPEN' as const] : []),
      ...(looksLeft ? ['LOOKS_LEFT' as const] : []),
      ...(!isGone && open.some(({ secondFactor }) => secondFactor === 'OFF') ? ['NO_SECOND_FACTOR' as const] : [])
    ];
  }

  /** Two entries with one address name each other. */
  sameAs({ id, email }: StoredPerson): PersonSuggestion | null {
    const other = [...this.people.values()].find((person) => email !== null && person.email === email && person.id !== id && !this.apart.has(pairOf(id, person.id)));

    return other ? { personId: other.id, name: other.name, why: 'SAME_EMAIL' } : null;
  }

  all(ownerOf: (personId: string) => Owner | null): Found {
    const free = [...this.accounts.values()].filter((account) => account.personId === null && isOpen(account));
    // When the person who answers for it leaves, somebody else has to.
    const isAbandoned = ({ responsibleId }: StoredAccount) => responsibleId !== null && !this.people.get(responsibleId)?.active;
    const isShared = (account: StoredAccount) => !isAbandoned(account) && (account.purpose !== null || account.kind === 'SERVICE');

    return {
      strays: free.filter((account) => !isShared(account)).map((account) => ({ account: this.view(account), suggestion: this.suggestionFor(account), purpose: account.purpose, responsible: account.responsibleId ? ownerOf(account.responsibleId) : null })),
      shared: free.filter(isShared).map((account) => ({ account: this.view(account), purpose: account.purpose, responsible: account.responsibleId ? ownerOf(account.responsibleId) : null })),
      places: [...this.places].map(([provider, { sourceId, hoursAgo }]) => {
        const { place, problem, hidden } = PLACES.find((item) => item.provider === provider)!;

        return { provider, product: productOf(provider), place, sourceId, problem, hidden, readAt: this.time(hoursAgo * HOUR) };
      })
    };
  }

  private account(id: string): StoredAccount {
    const account = this.accounts.get(id);

    if (!account) throw new Rejection(404, 'ACCOUNT_NOT_FOUND', 'There is no such account');

    return account;
  }

  private person(id: string): StoredPerson {
    const person = this.people.get(id);

    if (!person) throw new Rejection(404, 'PERSON_NOT_FOUND', 'There is no such person');

    return person;
  }

  private suggestionFor({ provider, login, email }: StoredAccount): PersonSuggestion | null {
    const all = [...this.people.values()];
    const byEmail = email ? all.find((person) => person.email === email) : undefined;
    const person = byEmail ?? (provider === 'github' ? all.find(({ githubName }) => githubName === login) : undefined);

    return person ? { personId: person.id, name: person.name, why: byEmail ? 'SAME_EMAIL' : 'SAME_GITHUB_NAME' } : null;
  }

  /** Only an account of a sign-in system says that somebody left. */
  private closedOf(id: string): readonly StoredAccount[] {
    return this.accountsOf(id).filter((account) => !isOpen(account) && !['github', 'aws'].includes(account.provider));
  }

  private time(age: number): string {
    return new Date(this.now - age).toISOString();
  }
}

function pairOf(id: string, other: string): string {
  return [id, other].sort().join('/');
}

export function isOpen({ state = 'ACTIVE' }: Pick<StoredAccount, 'state'>): boolean {
  return state === 'ACTIVE';
}
