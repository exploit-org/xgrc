import type { AreaId, AssetSummary, Computer, ComputerReading, Decision, NewVendor, ProofStatus, RiskState, Source, SystemImpact, SystemState, VendorSuggestion } from '../../../src/model/api.gen.ts';
import type { PersonId } from './people.ts';

/** The imaginary company of the approved mockup, with every state that a page has to show. */

export const ORGANIZATION = 'Tinybarge';

export type ExampleSource = {
  readonly id: string;
  readonly kind: 'aws' | 'azure' | 'devices' | 'directory' | 'gcp' | 'github' | 'gitlab' | 'linux' | 'oci' | 'crm';
  readonly silentHours: number;
  readonly registeredDays: number;
  readonly sees: readonly string[];
  /** Nobody has agreed yet that its answers count. */
  readonly waits?: boolean;
  readonly scopes: readonly Pick<Source['scopes'][number], 'name' | 'complete' | 'problem'>[];
};
export type ControlAnswer = {
  readonly status: ProofStatus;
  readonly note?: string;
  readonly failed?: readonly string[];
  /** The check that answered, when it is not the first one of the control. */
  readonly check?: string;
};
export type AssetData = {
  readonly id: string;
  readonly name: string;
  readonly detail?: string;
  readonly types: AssetSummary['types'];
  readonly place: string;
  readonly systemId: string | null;
  readonly state?: AssetSummary['state'];
  readonly seen: Readonly<Record<string, readonly string[]>>;
  readonly joinedBy?: string;
  readonly suggestedOwner?: PersonId;
  readonly foundDaysAgo: number;
  readonly controls: Readonly<Record<string, ControlAnswer>>;
};
/** The answers about an outage, without who gave them. */
export type ImpactData = Omit<SystemImpact, 'answeredBy' | 'answeredAt' | 'current'> & { readonly answeredDaysAgo: number };
export type SystemData = { readonly impact: ImpactData | null; readonly needs?: readonly string[] } & Pick<SystemState, 'name' | 'purpose' | 'data' | 'vendors' | 'audited' | 'notAuditedReason' | 'rules'> & {
  readonly id: string;
  readonly owner: PersonId;
  /** Runs it for the owner. */
  readonly operator?: PersonId;
  /** The person has not answered yet. */
  readonly offered?: boolean;
};
export type VendorData = Omit<NewVendor, 'owner' | 'approve' | 'override'> & { readonly id: string; readonly owner: PersonId; readonly sourceKind?: string };
export type RiskData = Pick<RiskState, 'title' | 'level' | 'residual' | 'treatment' | 'systems' | 'reason'> & {
  readonly id: string;
  readonly owner: PersonId;
  readonly template: string | null;
  readonly accepted?: { readonly by: PersonId; readonly reason: string; readonly untilDays: number };
  readonly dueInDays?: number;
};
export type DecisionData = Pick<Decision, 'id' | 'controlId' | 'target' | 'targetId' | 'kind' | 'reason'> & { readonly untilDays: number | null };
export type TaskPlan = { readonly topic: string; readonly owner: PersonId; readonly dueInDays: number; readonly doneDaysAgo?: number; readonly result?: string };

const OK: ControlAnswer = { status: 'PROVEN' };
const BAD: ControlAnswer = { status: 'BROKEN' };
const CODE_OK = {
  'development.peer-review': OK,
  'development.tested-changes': OK,
  'development.leaked-secrets': OK,
  'development.vulnerable-dependencies': OK
};
const REPOSITORY = ['Branch rules', 'Security alerts'];
const CLOUD = '482915067733, eu-west-1';

const read = (name: string) => ({ name, complete: true, problem: null });

const ACCOUNT_FACTS = ['Accounts', 'Second factors', 'Administrators'];

export const SOURCES: readonly ExampleSource[] = [
  { id: 'aws-production', kind: 'aws', silentHours: 2, registeredDays: 83, sees: ['Databases', 'File stores', 'Servers', 'People and keys', 'Records of changes'], scopes: [read('482915067733/global'), read('482915067733/eu-west-1')] },
  { id: 'tinybarge', kind: 'github', silentHours: 2, registeredDays: 83, sees: ['Repositories', 'Branch rules', 'Security alerts', 'Sign-in rules'], scopes: [read('tinybarge')] },
  { id: 'edge-1', kind: 'linux', silentHours: 74, registeredDays: 40, sees: ['Sign-in over SSH', 'Disks', 'Clock'], scopes: [read('edge-1')] },
  { id: 'google', kind: 'directory', silentHours: 3, registeredDays: 61, sees: ACCOUNT_FACTS, scopes: [read('tinybarge.example/google')] },
  { id: 'microsoft', kind: 'directory', silentHours: 3, registeredDays: 33, sees: ACCOUNT_FACTS, scopes: [read('tinymaps.example/entra')] },
  { id: 'keycloak', kind: 'directory', silentHours: 5, registeredDays: 61, sees: ACCOUNT_FACTS, scopes: [{ name: 'guests/keycloak', complete: false, problem: 'LIST_KEEPS_CHANGING' }] },
  { id: 'fleet', kind: 'devices', silentHours: 2, registeredDays: 20, sees: ['Laptops', 'Disk encryption', 'Screen lock'], scopes: [read('fleet.tinybarge.example/fleet')] },
  { id: 'crm', kind: 'crm', silentHours: 1, registeredDays: 12, sees: ['Administrators on the side of the customers', 'Exports of customer data from the CRM', 'People who work in the CRM'], scopes: [{ name: 'crm.tinybarge.example/main', complete: false, problem: 'FIELD_WRONG secondFactor' }] },
  { id: 'aws-people', kind: 'directory', silentHours: 4, registeredDays: 61, sees: ['Accounts'], scopes: [read('d-93671b20ac/aws')] },
  {
    id: 'aws-backups',
    kind: 'aws',
    silentHours: 5,
    registeredDays: 1,
    sees: ['Databases', 'File stores'],
    waits: true,
    scopes: [read('915038201144/eu-west-1'), { name: '700214558102/global', complete: false, problem: 'VIEW_NOT_CONFIGURED' }, { name: '700214558102/eu-west-1', complete: false, problem: 'AccessDenied (not read: 2)' }]
  }
];

export const ASSETS: readonly AssetData[] = [
  {
    id: 'a-orders',
    name: 'shop-orders',
    types: ['DATABASE'],
    place: CLOUD,
    systemId: 'shop',
    seen: { 'aws-production': ['Databases'] },
    foundDaysAgo: 83,
    controls: {
      'operations.backups': BAD,
      'data.encryption-at-rest': { ...OK, check: 'aws.rds-encrypted' },
      'data.no-public-exposure': { ...OK, check: 'aws.rds-not-public' }
    }
  },
  { id: 'a-uploads', name: 'shop-uploads', types: ['FILE_STORE'], place: CLOUD, systemId: 'shop', seen: { 'aws-production': ['File stores'] }, foundDaysAgo: 83, controls: { 'data.no-public-exposure': BAD } },
  { id: 'a-api', name: 'tinybarge/shop-api', types: ['CODE'], place: 'tinybarge', systemId: 'shop', seen: { tinybarge: REPOSITORY }, foundDaysAgo: 83, controls: CODE_OK },
  {
    id: 'a-edge',
    name: 'edge-1',
    types: ['SERVER'],
    place: CLOUD,
    systemId: 'shop',
    seen: { 'aws-production': ['Servers', 'Disks'], 'edge-1': ['Sign-in over SSH', 'Disks', 'Clock'] },
    joinedBy: 'i-0ab3f',
    foundDaysAgo: 40,
    controls: {
      'data.encryption-at-rest': { ...OK, check: 'aws.volumes-encrypted', note: 'AWS answered. This cannot be seen from inside the server' },
      'access.remote-admin': { status: 'STALE', note: 'Linux has been silent for 3 days' },
      'operations.time-sync': { status: 'UNKNOWN', note: 'Linux has been silent for 3 days' }
    }
  },
  { id: 'a-shop-old', name: 'shop-orders-old', types: ['DATABASE'], place: CLOUD, systemId: 'shop', state: 'GONE', seen: { 'aws-production': ['Databases'] }, foundDaysAgo: 83, controls: {} },
  { id: 'a-web', name: 'tinybarge/site-web', types: ['CODE'], place: 'tinybarge', systemId: 'site', seen: { tinybarge: REPOSITORY }, foundDaysAgo: 83, controls: { ...CODE_OK, 'development.peer-review': BAD } },
  { id: 'a-pictures', name: 'site-pictures', types: ['FILE_STORE'], place: CLOUD, systemId: 'site', seen: { 'aws-production': ['File stores'] }, foundDaysAgo: 83, controls: { 'data.no-public-exposure': { status: 'NOT_APPLICABLE' } } },
  {
    id: 'a-account',
    name: 'tinybarge-main',
    detail: '482915067733',
    types: ['ACCOUNT'],
    place: 'AWS',
    systemId: 'platform',
    seen: { 'aws-production': ['People and keys', 'Records of changes', 'Network'] },
    foundDaysAgo: 83,
    controls: {
      'access.mfa': { ...BAD, failed: ['sofia.reyes', 'contractor-ops'] },
      'access.root-account': OK,
      'access.key-rotation': { ...BAD, failed: ['AKIA…7QH2'] },
      'operations.audit-trail': OK,
      'operations.network-ingress': OK,
      'data.encryption-at-rest': OK
    }
  },
  { id: 'a-organization', name: 'tinybarge', types: ['ACCOUNT'], place: 'GitHub', systemId: 'platform', seen: { tinybarge: ['Sign-in rules'] }, foundDaysAgo: 83, controls: { 'access.mfa': { ...OK, check: 'github.two-factor' } } },
  { id: 'a-infra', name: 'tinybarge/infra', types: ['CODE'], place: 'tinybarge', systemId: 'platform', seen: { tinybarge: REPOSITORY }, foundDaysAgo: 83, controls: CODE_OK },
  { id: 'a-map', name: 'map-service', types: ['SERVICE'], place: CLOUD, systemId: 'map', seen: { 'aws-production': ['Servers'] }, foundDaysAgo: 60, controls: {} },
  { id: 'a-partner', name: 'tinybarge/partner-portal', types: ['CODE'], place: 'tinybarge', systemId: 'partner-portal', seen: { tinybarge: REPOSITORY }, foundDaysAgo: 20, controls: CODE_OK },
  { id: 'a-export', name: 'shop-export-old', types: ['FILE_STORE'], place: CLOUD, systemId: null, state: 'NEW', seen: { 'aws-production': ['File stores'] }, suggestedOwner: 'theo', foundDaysAgo: 1, controls: { 'data.no-public-exposure': OK } },
  {
    id: 'a-hackathon',
    name: 'tinybarge/hackathon-2024',
    types: ['CODE'],
    place: 'tinybarge',
    systemId: null,
    state: 'NEW',
    seen: { tinybarge: ['Repositories'] },
    foundDaysAgo: 2,
    controls: { 'development.peer-review': { status: 'NOTHING_TO_CHECK', note: 'The repository is archived' } }
  }
];

const startsWith = (value: string) => [{ kind: 'NAME_PREFIX' as const, sourceId: null, value }];
const AUDITED = { audited: true, notAuditedReason: null };

export const SYSTEMS: readonly SystemData[] = [
  { id: 'shop', name: 'Shop', purpose: 'Takes orders and payments', owner: 'theo', operator: 'mira', data: ['customer-data', 'source-code'], impact: { noticedBy: 'CUSTOMERS', reason: 'MONEY', mtdMinutes: 1440, rtoMinutes: 240, rpoMinutes: 60, rebuildable: false, answeredDaysAgo: 82 }, needs: ['platform'], vendors: ['aws', 'stripe'], ...AUDITED, rules: startsWith('shop-') },
  { id: 'site', name: 'Website', purpose: 'Tells about the company', owner: 'theo', data: ['public-information'], impact: { noticedBy: 'CUSTOMERS', reason: 'WORK', mtdMinutes: 4320, rtoMinutes: 1440, rpoMinutes: null, rebuildable: true, answeredDaysAgo: 82 }, vendors: ['aws'], audited: false, notAuditedReason: 'It holds only public pages', rules: startsWith('site-') },
  { id: 'platform', name: 'Platform', purpose: 'Everything else stands on it', owner: 'mira', data: ['credentials'], impact: { noticedBy: 'COLLEAGUES', reason: 'CONTRACT', mtdMinutes: 1440, rtoMinutes: 480, rpoMinutes: 1440, rebuildable: false, answeredDaysAgo: 400 }, vendors: ['aws', 'github'], ...AUDITED, rules: [] },
  { id: 'map', name: 'Truck map', purpose: 'Shows the trucks on a map', owner: 'jonas', data: [], impact: { noticedBy: 'COLLEAGUES', reason: 'WORK', mtdMinutes: 10080, rtoMinutes: 4320, rpoMinutes: 1440, rebuildable: false, answeredDaysAgo: 82 }, vendors: ['aws'], ...AUDITED, rules: [] },
  { id: 'partner-portal', name: 'Partner portal', purpose: 'Shows partners their orders', owner: 'theo', offered: true, data: [], impact: null, vendors: [], ...AUDITED, rules: [] },
  { id: 'office-backup', name: 'Office backup', purpose: null, owner: 'mira', data: ['internal-documents'], impact: { noticedBy: 'NOBODY', reason: null, mtdMinutes: 43200, rtoMinutes: 10080, rpoMinutes: 10080, rebuildable: false, answeredDaysAgo: 82 }, vendors: [], ...AUDITED, rules: [] }
];

const report = (issuer: string, location: string, duties: readonly (readonly [string, string | null])[] = []): NewVendor['assurances'][number] => ({
  kind: 'SOC2_TYPE2',
  issuer,
  coversUntil: '2026-09-30',
  proof: { location, documentHash: null, fileHash: null },
  reading: { coversOurService: true, cleanOpinion: true, failures: null, duties: duties.map(([text, controlId]) => ({ text, controlId, taskId: null, notForUs: null })) },
  acceptedReason: null
});

export const VENDORS: readonly VendorData[] = [
  {
    id: 'aws',
    sourceKind: 'aws',
    name: 'Amazon Web Services',
    purpose: 'Our systems run here',
    owner: 'mira',
    data: ['customer-data', 'credentials'],
    canChange: true,
    stops: ['shop', 'site', 'platform'],
    usedSince: '2023-04-01',
    agreement: { signedOn: '2026-01-12', coversDataProtection: true, location: 'AWS Artifact', fileHash: null },
    assurances: [report('Ernst & Young', 'AWS Artifact', [['Turn on the second factor', 'access.mfa'], ['Keep backups', null]])],
    fallback: null,
    subservice: true
  },
  { id: 'github', sourceKind: 'github', name: 'GitHub', purpose: 'Keeps the source code', owner: 'mira', data: ['source-code', 'credentials'], canChange: true, stops: ['platform'], usedSince: '2022-11-01', agreement: null, assurances: [report('KPMG', 'GitHub settings')], fallback: 'Everybody has a full copy of the code', subservice: false },
  { id: 'stripe', name: 'Stripe', purpose: 'Takes payments', owner: 'dana', data: ['customer-data', 'payment-data'], canChange: false, stops: ['shop'], usedSince: '2023-06-01', agreement: { signedOn: '2026-03-03', coversDataProtection: true, location: 'Company drive, Contracts', fileHash: null }, assurances: [], fallback: 'Bank transfer', subservice: false },
  { id: 'payroll', name: 'Payroll service', purpose: 'Calculates salaries', owner: 'dana', data: ['employee-data'], canChange: false, stops: [], usedSince: null, agreement: null, assurances: [], fallback: null, subservice: false },
  { id: 'figma', name: 'Figma', purpose: 'Drawings of the interface', owner: 'dana', data: ['internal-documents'], canChange: false, stops: [], usedSince: null, agreement: null, assurances: [], fallback: null, subservice: false }
];

const level = (likelihood: number, impact: number) => ({ likelihood, impact });

export const RISKS: readonly RiskData[] = [
  { id: 'stolen-sign-in', template: 'stolen-sign-in', title: 'Somebody signs in with an account that is not theirs', owner: 'mira', systems: ['platform', 'shop'], level: level(2, 2), residual: level(1, 2), treatment: 'MITIGATE', reason: null, dueInDays: 40 },
  { id: 'public-data-store', template: 'public-data-store', title: 'Customer data is open to the internet by mistake', owner: 'theo', systems: ['shop'], level: level(1, 2), residual: level(0, 2), treatment: 'MITIGATE', reason: null, dueInDays: -4 },
  { id: 'lost-database', template: 'lost-database', title: 'A database is deleted or damaged', owner: 'theo', systems: ['shop'], level: level(1, 1), residual: level(0, 1), treatment: 'MITIGATE', reason: null },
  { id: 'cloud-region-outage', template: 'cloud-region-outage', title: 'The cloud provider has a long outage', owner: 'mira', systems: ['shop'], level: level(1, 2), residual: level(1, 2), treatment: 'ACCEPT', reason: null, accepted: { by: 'anna', reason: 'A second region costs more than the outage', untilDays: 210 } },
  { id: 'changed-website', template: null, title: 'Somebody changes a page of the website', owner: 'theo', systems: ['site'], level: level(1, 0), residual: level(1, 0), treatment: 'ACCEPT', reason: 'We would notice it within an hour' }
];

/** Controls that look at records of the company and not at assets. */
export const RECORD_CONTROLS: Readonly<Record<string, ProofStatus>> = {
  'governance.independent-approval': 'PROVEN',
  'governance.risk-method': 'UNKNOWN',
  'governance.risk-register': 'PROVEN',
  'governance.exceptions': 'PROVEN',
  'governance.applicability': 'UNKNOWN',
  'governance.returned-computers': 'PROVEN',
  'governance.vendor-register': 'BROKEN',
  'governance.vendor-exit': 'NOTHING_TO_CHECK',
  'access.leavers': 'BROKEN',
  'access.account-owners': 'BROKEN',
  'governance.asset-inventory': 'BROKEN'
};

export const DECISIONS: readonly DecisionData[] = [
  { id: 'd-pictures', controlId: 'data.no-public-exposure', target: 'ASSET', targetId: 'a-pictures', kind: 'NOT_APPLICABLE', reason: 'Open on purpose: pictures of the website', untilDays: null },
  { id: 'd-keys', controlId: 'access.key-rotation', target: 'ASSET', targetId: 'a-account', kind: 'EXCEPTION', reason: 'The old billing program needs this key until it moves in February', untilDays: 55 }
];

export const COMPUTERS: readonly (Pick<Computer, 'id' | 'model' | 'serialNumber'> & { readonly holder: PersonId | null; readonly returnedDaysAgo?: number })[] = [
  { id: 'pc-1', model: 'MacBook Pro 14', serialNumber: 'C02X1', holder: 'theo' },
  { id: 'pc-2', model: 'MacBook Air', serialNumber: 'C02X7', holder: 'dana' },
  { id: 'pc-3', model: 'ThinkPad X1', serialNumber: 'PF3K', holder: 'mira' },
  { id: 'pc-4', model: 'MacBook Pro 13', serialNumber: 'C01K9', holder: 'jonas' },
  { id: 'pc-5', model: 'MacBook Air', serialNumber: 'C02A3', holder: 'sofia', returnedDaysAgo: 3 },
  { id: 'pc-6', model: 'ThinkPad X1', serialNumber: 'PF9Q', holder: null }
];

/** What Fleet knows. The first three are in the list above too. */
export const READ_COMPUTERS: readonly { readonly number: number; readonly model: string; readonly serialNumber: string; readonly email: string; readonly silentDays?: number; readonly reading?: Partial<ComputerReading> }[] = [
  { number: 11, model: 'MacBook Pro 14', serialNumber: 'C02X1', email: 'theo@tinybarge.example' },
  { number: 12, model: 'MacBook Air', serialNumber: 'C02X7', email: 'dana@tinybarge.example', reading: { screenLock: 'off' } },
  { number: 13, model: 'MacBook Pro 13', serialNumber: 'C01K9', email: 'jonas@tinybarge.example', silentDays: 4 },
  { number: 14, model: 'MacBook Air', serialNumber: 'C02M4', email: 'anna@tinybarge.example' },
  { number: 15, model: 'ThinkPad T14', serialNumber: 'PF7T', email: 'mira@tinybarge.example', reading: { platform: 'windows', osVersion: 'Windows 11 Pro 10.0.26100', diskEncryption: 'off' } },
  { number: 16, model: 'MacBook Air', serialNumber: 'C02Q8', email: 'jonas@tinybarge.example', silentDays: 61 },
  { number: 17, model: 'Latitude 7450', serialNumber: 'DL44', email: 'max@elsewhere.example', reading: { platform: 'windows', osVersion: 'Windows 11 Pro 10.0.22631', osAccepted: 'no' } }
];

export const TASKS: readonly TaskPlan[] = [
  { topic: 'access-review', owner: 'theo', dueInDays: 9, doneDaysAgo: 82, result: 'Removed two people, everything else is right' },
  { topic: 'people-checklist', owner: 'dana', dueInDays: 9, doneDaysAgo: 82, result: 'Two people joined, nobody left' },
  { topic: 'laptop-check', owner: 'dana', dueInDays: 9, doneDaysAgo: 82, result: 'All three laptops are encrypted' },
  { topic: 'alert-check', owner: 'dana', dueInDays: 9 },
  { topic: 'problem-fixes', owner: 'dana', dueInDays: 9 },
  { topic: 'threat-news', owner: 'dana', dueInDays: 9, doneDaysAgo: 82, result: 'Nothing about our tools' },
  { topic: 'management-review', owner: 'anna', dueInDays: 39 },
  { topic: 'incident-drill', owner: 'mira', dueInDays: 74 },
  { topic: 'restore-test', owner: 'mira', dueInDays: -5, doneDaysAgo: 370, result: 'Restored in 38 minutes' },
  { topic: 'security-training', owner: 'dana', dueInDays: 150, doneDaysAgo: 215, result: '11 of 11 people took part' },
  { topic: 'independent-check', owner: 'oskar', dueInDays: 24 },
  { topic: 'code-of-conduct', owner: 'dana', dueInDays: 150, doneDaysAgo: 215, result: 'Everybody has signed it' }
];

export const DECIDER: PersonId = 'anna';

/** Theo has just got the technology, and Mira has said that the contracts are not hers. */
export const AREA_OWNERS: readonly { readonly id: AreaId; readonly owner: PersonId; readonly daysAgo: number }[] = [
  { id: 'technology', owner: 'theo', daysAgo: 0 },
  { id: 'people', owner: 'dana', daysAgo: 81 },
  { id: 'contracts', owner: 'mira', daysAgo: 81 },
  { id: 'security', owner: 'dana', daysAgo: 81 },
  { id: 'decisions', owner: 'anna', daysAgo: 81 }
];

/** Programs that GitHub knows and nobody has recorded. */
export const VENDOR_SUGGESTIONS: readonly VendorSuggestion[] = [
  { id: 'github-app-vercel', name: 'Vercel', sourceId: 'tinybarge', reason: 'GitHub App', canChange: true, since: '2025-02-11T09:00:00Z' },
  { id: 'github-app-linear', name: 'Linear', sourceId: 'tinybarge', reason: 'GitHub App', canChange: false, since: null }
];

/** Who answers for data. The others have nobody yet. */
export const DATA_OWNERS: Readonly<Record<string, PersonId>> = { 'customer-data': 'dana', 'employee-data': 'anna', 'source-code': 'mira' };
export const CONTROL_OWNERS: Readonly<Record<string, PersonId>> = { 'access.mfa': 'mira', 'operations.backups': 'theo', 'task.access-review': 'dana' };
