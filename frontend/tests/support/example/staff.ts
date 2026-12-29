import type { Account, AccountPlace } from '../../../src/model/api.gen.ts';
import type { PersonId } from './people.ts';

/** Everybody else at Tinybarge. They have no role, and most of them have never opened XGRC. */
export type Colleague = {
  readonly id: string;
  readonly name: string;
  readonly email: string | null;
  readonly githubName?: string;
  readonly leftDaysAgo?: number;
  readonly erased?: boolean;
};
export type AccountData = {
  readonly id: string;
  readonly provider: Account['provider'];
  readonly login: string;
  readonly personId: string | null;
  readonly name?: string;
  readonly email?: string;
  readonly kind?: Account['kind'];
  readonly state?: Account['state'];
  readonly administrator?: Account['administrator'];
  readonly secondFactor?: Account['secondFactor'];
  /** Null when the place does not say it. */
  readonly signedInDaysAgo?: number | null;
  readonly joined?: Account['joined'];
  readonly purpose?: string;
  readonly responsible?: PersonId;
};

export const LEFT_DAYS_AGO: Partial<Record<PersonId, number>> = { jonas: 12 };

export const STAFF: readonly Colleague[] = [
  { id: 'priya', name: 'Priya Nair', email: 'priya@tinybarge.example' },
  { id: 'ben', name: 'Ben Carter', email: 'ben@tinybarge.example' },
  { id: 'hana', name: 'Hana Sato', email: 'hana@tinybarge.example' },
  { id: 'alex', name: 'Alex Kim', email: 'alex.kim@tinybarge.example' },
  { id: 'alexandra', name: 'Alex Kim', email: 'a.kim@tinybarge.example' },
  { id: 'leo', name: 'Leo Martin', email: 'leo@tinybarge.example', githubName: 'leomartin' },
  { id: 'nina', name: 'Nina Petrova', email: 'nina@tinybarge.example' },
  { id: 'paul', name: 'Paul Schmidt', email: 'paul@agency.example' },
  { id: 'elena', name: 'Elena Rossi', email: 'elena@tinybarge.example' },
  { id: 'elena-maps', name: 'E. Rossi', email: 'elena@tinybarge.example' },
  { id: 'emma', name: 'Emma Fischer', email: 'emma@tinybarge.example' },
  { id: 'lucas', name: 'Lucas Moreau', email: 'lucas@tinybarge.example' },
  { id: 'ines', name: 'Ines Costa', email: 'ines@tinybarge.example', githubName: 'inescosta' },
  { id: 'yusuf', name: 'Yusuf Demir', email: 'yusuf@tinybarge.example' },
  { id: 'marta', name: 'Marta Lopez', email: 'marta@tinybarge.example', leftDaysAgo: 96 },
  { id: 'person-17', name: '#3f21c09a', email: null, leftDaysAgo: 210, erased: true }
];

const DAYS_NEVER_SAID = null;
type Rest = Partial<Omit<AccountData, 'id' | 'provider' | 'login' | 'personId'>>;

const account = (provider: Account['provider'], login: string, personId: string | null, rest: Rest = {}): AccountData => ({ id: `${provider === 'directory/aws' ? 'aws-people' : provider.split('/').at(-1)}-${login.replace(/[^a-z0-9]+/gi, '-')}`, provider, login, personId, ...rest });
const google = (login: string, personId: string | null, rest: Rest = {}) => account('directory/google', `${login}@tinybarge.example`, personId, { joined: 'FIRST', secondFactor: 'ON', administrator: 'NO', signedInDaysAgo: 1, ...rest });
const github = (login: string, personId: string | null, rest: Rest = {}) => account('github', login, personId, { joined: 'BY_PERSON', secondFactor: 'ON', administrator: 'NO', signedInDaysAgo: DAYS_NEVER_SAID, ...rest });
const keycloak = (login: string, personId: string | null, rest: Rest = {}) => account('directory/keycloak', login, personId, { joined: 'FIRST', secondFactor: 'ON', administrator: 'NO', signedInDaysAgo: 4, ...rest });
const entra = (login: string, personId: string | null, rest: Rest = {}) => account('directory/entra', `${login}@tinymaps.example`, personId, { joined: 'FIRST', secondFactor: 'ON', administrator: 'NO', signedInDaysAgo: 3, ...rest });
const cloud = (login: string, personId: string | null, rest: Rest = {}) => account('directory/aws', login, personId, { joined: 'BY_NUMBER', secondFactor: 'ELSEWHERE', administrator: 'UNKNOWN', signedInDaysAgo: DAYS_NEVER_SAID, ...rest });
const aws = (login: string, personId: string | null, rest: Rest = {}) => account('aws', login, personId, { joined: 'BY_PERSON', secondFactor: 'ON', administrator: 'NO', signedInDaysAgo: 9, ...rest });

const CLOSED = { state: 'SUSPENDED' } as const;
const ALONE = { joined: 'NOT_JOINED' } as const;

export const ACCOUNTS: readonly AccountData[] = [
  google('dana', 'dana', { administrator: 'YES' }),
  github('danaweiss', 'dana'),
  google('mira', 'mira', { administrator: 'YES' }),
  github('miraokafor', 'mira', { administrator: 'YES' }),
  cloud('mira', 'mira', { administrator: 'YES' }),
  google('theo', 'theo'),
  github('tbrandt', 'theo'),
  cloud('theo', 'theo'),
  google('anna', 'anna', { signedInDaysAgo: 5 }),
  google('sofia', 'sofia'),
  aws('sofia.reyes', 'sofia', { secondFactor: 'OFF', signedInDaysAgo: 41 }),
  google('kaan', 'kaan', { administrator: 'YES' }),
  cloud('kaan', 'kaan', { administrator: 'YES' }),
  keycloak('oskar.holm', 'oskar', { kind: 'GUEST' }),
  keycloak('lena.vogt', 'lena', { kind: 'GUEST', signedInDaysAgo: 1 }),

  // Left, and two doors are still open.
  google('jonas', 'jonas', { ...CLOSED, signedInDaysAgo: 13 }),
  github('jonaslind', 'jonas'),
  aws('jonas.lind', 'jonas', { administrator: 'YES', signedInDaysAgo: 3 }),
  // Nobody has said that these two left.
  google('priya', 'priya', { ...CLOSED, signedInDaysAgo: 30 }),
  github('priyanair', 'priya'),
  google('ben', 'ben', { state: 'DELETED', signedInDaysAgo: 22 }),
  // The company moved this team from Keycloak to Google.
  keycloak('hana.sato', 'hana', { state: 'GONE', signedInDaysAgo: 60 }),
  google('hana', 'hana', { joined: 'BY_PERSON' }),

  google('alex.kim', 'alex'),
  google('a.kim', 'alexandra', { signedInDaysAgo: 2 }),
  github('akim-design', 'alexandra'),
  google('leo', 'leo'),
  github('leomartin', 'leo', { administrator: 'YES', secondFactor: 'OFF' }),
  cloud('nina', 'nina', { joined: 'FIRST', secondFactor: 'UNKNOWN' }),
  entra('paul_agency.example', 'paul', { kind: 'GUEST', signedInDaysAgo: 140 }),
  google('elena', 'elena'),
  entra('elena', 'elena-maps'),
  google('emma', 'emma'),
  google('lucas', 'lucas'),
  entra('lucas', 'lucas', { joined: 'BY_PERSON' }),
  google('ines', 'ines'),
  google('yusuf', 'yusuf', { secondFactor: 'OFF' }),
  google('marta', 'marta', { state: 'DELETED', signedInDaysAgo: 97 }),
  github('martalopez', 'marta', { state: 'GONE' }),
  account('directory/google', '', 'person-17', { joined: 'FIRST', state: 'DELETED', signedInDaysAgo: 211 }),

  // Nobody knows yet whose these are. The addresses and the names in GitHub lead to four of them.
  github('emma-codes', null, { ...ALONE, name: 'Emma', email: 'emma@tinybarge.example' }),
  github('inescosta', null, ALONE),
  github('jlind-work', null, { ...ALONE, name: 'Jonas L.', email: 'jonas@tinybarge.example', administrator: 'YES' }),
  aws('contractor-ops', null, { ...ALONE, administrator: 'YES', secondFactor: 'OFF', signedInDaysAgo: 64 }),
  google('info', null, { ...ALONE, name: 'Info', secondFactor: 'OFF' }),
  keycloak('svc-import', null, { ...ALONE, kind: 'UNKNOWN', secondFactor: 'UNKNOWN', signedInDaysAgo: 0 }),

  entra('maps-sync', null, { ...ALONE, kind: 'SERVICE', name: 'Maps Sync', secondFactor: 'UNKNOWN' }),
  github('tinybarge-bot', null, { ...ALONE, purpose: 'Publishes new versions', responsible: 'mira' }),
  aws('terraform', null, { ...ALONE, administrator: 'YES', secondFactor: 'OFF', signedInDaysAgo: 1, purpose: 'Builds the cloud', responsible: 'kaan' }),
  google('orders', null, { ...ALONE, purpose: 'The mailbox for questions about orders', responsible: 'jonas' })
];

type Place = Pick<AccountPlace, 'provider' | 'place' | 'sourceId' | 'problem' | 'hidden'> & { readonly hoursAgo: number };

export const PLACES: readonly Place[] = [
  { provider: 'directory/google', place: 'tinybarge.example', sourceId: 'google', hoursAgo: 3, problem: null, hidden: [] },
  { provider: 'directory/entra', place: 'tinymaps.example', sourceId: 'microsoft', hoursAgo: 3, problem: null, hidden: [] },
  { provider: 'directory/keycloak', place: 'guests', sourceId: 'keycloak', hoursAgo: 5, problem: 'LIST_KEEPS_CHANGING', hidden: [] },
  { provider: 'directory/aws', place: 'd-93671b20ac', sourceId: 'aws-people', hoursAgo: 4, problem: 'SECOND_FACTOR_UNKNOWN', hidden: ['SECOND_FACTOR', 'LAST_SIGN_IN'] },
  { provider: 'github', place: 'tinybarge', sourceId: 'tinybarge', hoursAgo: 2, problem: null, hidden: ['LAST_SIGN_IN'] },
  { provider: 'aws', place: '482915067733', sourceId: 'aws-production', hoursAgo: 2, problem: null, hidden: [] }
];
