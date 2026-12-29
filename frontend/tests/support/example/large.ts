import type { SystemImpact } from '../../../src/model/api.gen.ts';
import type { ControlAnswer } from './data.ts';
import { DAY, type Company } from './Company.ts';
import { CONTROLS, RISK_TEMPLATES, type Framework } from './catalog.ts';
import { addManyIncidents } from './incidents.ts';
import { startLargeReview } from './reviews.ts';
import { asPerson, PEOPLE } from './people.ts';
import { addDays, addMonths, toDay } from '../../../src/util/calendar.ts';

/** A company with a hundred systems, to see whether every page still works. All of it is invented. */
const SYSTEMS = 100;
const ASSETS = 5_000;
const RISKS = 300;
const HIRED = 480;
const VENDORS = 40;
const POLICIES = 40;

const AREAS = ['Billing', 'Payments', 'Search', 'Checkout', 'Warehouse', 'Fleet', 'Support', 'Marketing', 'Analytics', 'Identity', 'Reporting', 'Partner', 'Mobile', 'Pricing', 'Catalog', 'Returns', 'Invoicing', 'Routing', 'Forecast', 'Messaging'];
const PARTS = ['API', 'Portal', 'Worker', 'Data lake', 'Gateway'];
const FIRST_NAMES = ['Ada', 'Boris', 'Carla', 'Daniel', 'Eva', 'Felix', 'Greta', 'Hugo', 'Irina', 'Jan', 'Katya', 'Luis'];
const LAST_NAMES = ['Adler', 'Bauer', 'Conti', 'Dubois', 'Egorov', 'Ferrari', 'Garcia', 'Hansen', 'Ivanov', 'Jensen', 'Kowalski', 'Larsen', 'Meyer', 'Novak', 'Olsen', 'Petrov', 'Quinn', 'Ricci', 'Santos', 'Tanaka', 'Urban', 'Varga', 'Weber'];
const KINDS = ['customer-data', 'payment-data', 'credentials', 'source-code', 'internal-documents', 'employee-data', 'public-information'];
const HARM_AFTER = [1_440, 4_320, 10_080, 4_320] as const;
const TREATMENTS = ['MITIGATE', 'MITIGATE', 'ACCEPT', 'TRANSFER', 'AVOID', 'MITIGATE'] as const;
/** Names of real frameworks with requirements that only fill the page. The catalog has the real ones. */
const OTHERS = ['PCI DSS', 'HIPAA Security Rule', 'NIST CSF', 'NIST SP 800-53', 'CIS Controls', 'GDPR', 'DORA', 'NIS2', 'TISAX', 'ISO/IEC 27017', 'ISO/IEC 27018', 'ISO/IEC 27701', 'CSA STAR'];

const at = <T>(list: readonly T[], index: number): T => list[index % list.length]!;
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export function grow(company: Company, now: number) {
  const people = hire(company);
  const systems = addSystems(company, people, now);

  addAssets(company, systems, now);
  addVendors(company, people, systems, now);
  addRisks(company, people, systems, now);
  addPolicies(company, people, now);
  addFrameworks(company, now);
  addManyIncidents(company, people, systems, now);
  startLargeReview(company, now);
}

export type Named = { readonly personId: string; readonly name: string };

function hire({ people, book }: Company): readonly Named[] {
  return Array.from({ length: HIRED }, (_, number) => {
    const id = `large-person-${number}`;
    const name = `${at(FIRST_NAMES, number)} ${at(LAST_NAMES, number * 7)}`;
    const login = `${name.toLowerCase().replace(' ', '.')}.${number}@tinybarge.example`;

    people.set(id, { id, name, email: login, roles: [], subject: null, active: true, leftOn: null, erased: false, engineer: false, githubName: null });
    book.accounts.set(`google-${id}`, { id: `google-${id}`, provider: 'directory/google', login, personId: id, joined: 'FIRST', joinedBy: null, purpose: null, responsibleId: null, secondFactor: number % 41 === 0 ? 'OFF' : 'ON', signedInDaysAgo: 1 });

    return { personId: id, name };
  });
}

const accepted = ({ personId, name }: Named) => ({ personId, subject: `subject-${personId}`, name });

function addSystems(company: Company, people: readonly Named[], now: number): readonly string[] {
  const moment = { person: asPerson(PEOPLE.dana), at: now - 60 * DAY };

  return Array.from({ length: SYSTEMS - company.systems.all().filter(({ state }) => !state.closed).length }, (_, number) => {
    const plain = `${at(AREAS, number)} ${at(PARTS, Math.floor(number / AREAS.length))}`;
    const name = company.systems.has(slug(plain)) ? `${plain} 2` : plain;
    const id = slug(name);

    company.systems.add(id, { name, purpose: `Internal service of the ${at(AREAS, number).toLowerCase()} team`, owner: accepted(at(people, number * 3)), operator: number % 4 === 0 ? accepted(at(people, number * 5 + 1)) : null, data: [at(KINDS, number), at(KINDS, number + 3)], impact: impactOf(number, now), needs: [], override: null, vendors: ['aws'], audited: true, notAuditedReason: null, rules: [{ kind: 'NAME_PREFIX', sourceId: null, value: `${id}-` }], closed: false, revision: 1, recordedBy: moment.person, recordedAt: new Date(moment.at).toISOString(), sequence: number }, moment);

    return id;
  });
}

/** Most systems have answers, some of them are old, and some want to be back very fast. */
function impactOf(number: number, now: number): SystemImpact | null {
  if (number % 9 === 5) return null;

  const mtdMinutes = at(HARM_AFTER, number);
  const daysAgo = number % 13 === 0 ? 420 : 90;

  return { noticedBy: number % 3 === 0 ? 'CUSTOMERS' : 'COLLEAGUES', reason: 'WORK', mtdMinutes, rtoMinutes: number % 17 === 0 ? 15 : mtdMinutes / 4, rpoMinutes: 60, rebuildable: false, answeredBy: asPerson(PEOPLE.dana), answeredAt: new Date(now - daysAgo * DAY).toISOString(), current: daysAgo < 365 };
}

const OK: ControlAnswer = { status: 'PROVEN' };

/** Mostly fine, and here and there something fails. */
function controlsOf(number: number): Readonly<Record<string, ControlAnswer>> {
  const fails = (every: number): ControlAnswer => (number % every === 0 ? { status: 'BROKEN' } : OK);

  switch (number % 4) {
    case 0:
      return { 'data.no-public-exposure': fails(212), 'data.encryption-at-rest': fails(300) };
    case 1:
      return { 'operations.backups': fails(97), 'data.encryption-at-rest': OK };
    case 2:
      return { 'development.peer-review': fails(118), 'development.tested-changes': OK, 'development.vulnerable-dependencies': fails(74) };
    default:
      return { 'data.encryption-at-rest': fails(183) };
  }
}

function addAssets(company: Company, systems: readonly string[], now: number) {
  const missing = ASSETS - company.assets.size;

  for (let number = 0; number < missing; number++) {
    const systemId = at(systems, number);
    // Every system gets assets of all kinds.
    const kind = number + Math.floor(number / systems.length);
    const types = at([['FILE_STORE'], ['DATABASE'], ['CODE'], ['SERVER']] as const, kind);
    const isNew = number % 125 === 124;

    company.addAsset({ id: `large-${number}`, name: `${systemId}-${at(['files', 'db', 'repo', 'node'], kind)}-${Math.floor(number / systems.length) + 1}`, types, place: '482915067733, eu-west-1', systemId: isNew ? null : systemId, ...(isNew ? { state: 'NEW' as const } : {}), seen: { [types[0] === 'CODE' ? 'tinybarge' : 'aws-production']: ['File stores'] }, foundDaysAgo: 30, controls: controlsOf(kind) }, now);
  }
}

function addVendors(company: Company, people: readonly Named[], systems: readonly string[], now: number) {
  const moment = { person: asPerson(PEOPLE.dana), at: now - 50 * DAY };

  for (let number = company.vendors.all().length; number < VENDORS; number++) {
    const name = `${at(AREAS, number * 3)} Cloud ${number}`;

    company.createVendor({ name, purpose: `Used by the ${at(AREAS, number).toLowerCase()} team`, owner: { personId: at(people, number).personId, name: at(people, number).name }, data: [at(KINDS, number)], canChange: number % 5 === 0, stops: [at(systems, number)], usedSince: '2024-02-01', agreement: number % 3 === 0 ? null : { signedOn: '2025-04-01', coversDataProtection: true, location: 'Company drive', fileHash: null }, assurances: [], fallback: number % 2 === 0 ? 'Switch to manual work' : null, override: null, subservice: false, approve: number % 7 !== 0 }, moment);
  }
}

function addRisks(company: Company, people: readonly Named[], systems: readonly string[], now: number) {
  const moment = { person: asPerson(PEOPLE.dana), at: now - 40 * DAY };
  const today = toDay(now);

  for (let number = company.risks.all().length; number < RISKS; number++) {
    const template = at(RISK_TEMPLATES, number);
    const treatment = at(TREATMENTS, number);
    const level = { likelihood: number % 3, impact: Math.floor(number / 3) % 3 };
    const isPlan = treatment === 'MITIGATE' || treatment === 'AVOID';
    const size = number % 50 === 0 ? 40 : (number % 4) + 1;

    company.risks.add(`large-risk-${number}`, {
      title: `${template.title}: ${at(AREAS, number)}`,
      description: template.description,
      owner: accepted(at(people, number * 2)),
      rated: true,
      level,
      residual: treatment === 'ACCEPT' ? level : { likelihood: 0, impact: Math.min(level.impact, 1) },
      treatment,
      reason: isPlan ? null : 'Agreed in the risk meeting',
      systems: [...new Set(Array.from({ length: size }, (_, index) => at(systems, number + index * 7)))],
      protections: template.protections,
      statements: [],
      acceptance: treatment === 'ACCEPT' && level.likelihood + level.impact > 2 ? { acceptedBy: asPerson(PEOPLE.anna), reason: 'Agreed in the risk meeting', until: addMonths(today, 5), exceptionReason: null } : null,
      money: null,
      dueBy: isPlan ? addDays(today, (number % 90) - 12) : null,
      transfer: treatment === 'TRANSFER' ? { name: 'Cyber insurance', vendorId: null, reference: `CY-${number}` } : null,
      doneOn: null,
      avoidance: treatment === 'AVOID' ? 'We do not store this data any more' : null,
      closed: false,
      method: 0,
      revision: 1,
      recordedBy: moment.person,
      recordedAt: new Date(moment.at).toISOString(),
      sequence: number
    }, moment);
  }
}

function addPolicies(company: Company, people: readonly Named[], now: number) {
  const author = { person: asPerson(PEOPLE.dana), at: now - 90 * DAY };
  const approver = { person: asPerson(PEOPLE.anna), at: now - 89 * DAY };

  for (let number = company.policies.all().length; number < POLICIES; number++) {
    const owner = at(people, number * 9);
    const id = company.policies.create({ text: { topics: [], answers: [], audience: 'EVERYBODY', title: `${at(AREAS, number)} standard ${number}`, purpose: null, scope: null, body: { format: 'DOCUMENT', markdown: `# ${at(AREAS, number)}\n\nEvery change needs a review.` } }, owner: { personId: owner.personId, name: owner.name } }, author);
    const { text, owner: responsible, effectiveFrom, reviewBy, revision } = company.policies.find(id).draft!;

    company.policies.save(id, { revision, text, owner: { personId: responsible.personId, name: responsible.name }, changeSummary: 'First version', effectiveFrom, reviewBy }, author);
    company.policies.submit(id, revision + 1);
    company.policies.approve(id, revision + 2, null, false, approver);
  }
}

function addFrameworks(company: Company, now: number) {
  const controls = CONTROLS.map(({ id }) => id);
  const added = OTHERS.map((name, index): Framework => {
    const size = 24 + index * 9;
    const requirement = (number: number) => ({ id: `${index + 1}.${number + 1}`, summary: `Example requirement ${number + 1} of ${name}`, needs: number % 11 === 10 ? [] : [at(controls, number * 5 + index)], helps: [] });

    return { id: slug(name), name, version: `Example ${2020 + (index % 6)}`, startsInUse: false, applicabilityStatement: false, sections: [0, 1, 2].map((part) => ({ id: `part-${part}`, title: `Part ${part + 1}`, optional: false, excludable: true, requirements: Array.from({ length: Math.floor(size / 3) }, (_, number) => requirement(part * 100 + number)) })) };
  });

  company.frameworks = [...company.frameworks, ...added];
  added.slice(0, 9).forEach(({ id }, index) => company.scopes.set(id, { revision: 1, sections: [], exclusions: [], periodFrom: addDays(toDay(now), -120), periodTo: addMonths(toDay(now), 2 + index), inUse: true }));
}
