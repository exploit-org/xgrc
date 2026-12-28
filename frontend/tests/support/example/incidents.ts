import type { IncidentChange, IncidentTimes, OwnerInput } from '../../../src/model/api.gen.ts';
import { addDays, toDay } from '../../../src/util/calendar.ts';
import type { Moment } from './Book.ts';
import { DAY, HOUR, type Company } from './Company.ts';
import type { StoredIncident } from './IncidentBook.ts';
import type { Named } from './large.ts';
import { asPerson, PEOPLE, type PersonId } from './people.ts';

const MINUTE = 60_000;
const at = <T>(list: readonly T[], index: number): T => list[index % list.length]!;
const time = (moment: number) => new Date(moment).toISOString();
const by = (person: PersonId, moment: number): Moment => ({ person: asPerson(PEOPLE[person]), at: moment });
const named = (person: PersonId): OwnerInput => ({ personId: person, name: PEOPLE[person].name });

/** One that is open since tonight, one that is over, and a report that was none. */
export function addIncidents(company: Company, now: number) {
  addClosed(company, now);
  addDismissed(company, now);
  addOpen(company, now);
}

function addOpen({ incidents, contents }: Company, now: number) {
  const noticed = now - 5 * HOUR;
  const log = contents.store('access-log.csv', Buffer.from('time,address,files\n02:14,203.0.113.7,412\n02:31,203.0.113.7,388\n'));
  const id = incidents.report(
    { title: 'Invoices of customers were open to everybody', description: 'A partner found the folder with invoices through a search engine. It opened without a password.', noticedAt: time(noticed), systems: ['shop'], proofs: [{ location: null, fileHash: log.hash }] },
    'theo',
    by('theo', noticed + 6 * MINUTE)
  );

  incidents.assess(id, { revision: 1, incident: true, reason: 'The invoices have names and addresses of customers', severity: 'high', lead: named('dana'), systems: ['shop'], data: ['customer-data'], personalData: 'YES' }, by('dana', noticed + 40 * MINUTE));
  incidents.note(id, { text: 'The folder was opened in the release of last week. Theo looks for every address that has read from it.', proofs: [] }, by('dana', noticed + 70 * MINUTE));
  incidents.note(id, { text: 'Two addresses have read 800 files last night.', proofs: [] }, by('theo', noticed + 160 * MINUTE));
}

function addClosed(company: Company, now: number) {
  const { incidents, tasks } = company;
  const noticed = now - 47 * DAY;
  const id = incidents.report({ title: 'Shop was down after a release', description: 'Every page answered with an error.', noticedAt: time(noticed), systems: ['shop'], proofs: [] }, 'mira', by('mira', noticed + 4 * MINUTE));
  const dana = (minutes: number) => by('dana', noticed + minutes * MINUTE);

  incidents.assess(id, { revision: 1, incident: true, reason: 'Customers could not order', severity: 'medium', lead: named('dana'), systems: ['shop'], data: [], personalData: 'NO' }, dana(9));
  incidents.note(id, { text: 'The release changed the database before the old version had stopped.', proofs: [{ location: 'https://github.com/tinybarge/shop-api/issues/219', fileHash: null }] }, dana(30));
  incidents.change(id, changeOf(incidents.find(id), { times: { began: time(noticed - 12 * MINUTE), noticed: time(noticed), contained: time(noticed + 20 * MINUTE), stopped: time(noticed - 12 * MINUTE), restored: time(noticed + 52 * MINUTE), dataLostSince: null }, cause: 'A change of the database needed the new version, and the old one was still running.', lessons: 'We noticed it quickly. Going back took too long, because nobody had tried it before.' }), dana(1_500));
  incidents.correct(id, { revision: incidents.find(id).revision, tasks: [{ title: 'Try going back to the last version in every release', owner: named('dana'), dueBy: addDays(toDay(now), -30) }] }, dana(1_510));
  incidents.close(id, { revision: incidents.find(id).revision, reason: null }, dana(1_520));

  const [task = ''] = incidents.find(id).corrections;

  company.completeTask(task, { revision: 1, result: 'Part of the release list now', proofs: [{ location: 'https://github.com/tinybarge/shop-api/pull/224', fileHash: null }], nextBy: null, checkOn: addDays(toDay(now), -1), restores: [] }, by('dana', now - 33 * DAY));
  tasks.set(task, { ...tasks.get(task)!, dueBy: addDays(toDay(now), -30) });
}

function addDismissed({ incidents }: Company, now: number) {
  const noticed = now - 20 * DAY;
  const id = incidents.report({ title: 'Strange e-mail that asks for a password', description: null, noticedAt: time(noticed), systems: [], proofs: [] }, 'sofia', by('sofia', noticed + 5 * MINUTE));

  incidents.assess(id, { revision: 1, incident: false, reason: 'It was the yearly test of our e-mail provider', severity: null, lead: null, systems: [], data: [], personalData: 'NO' }, by('dana', noticed + 3 * HOUR));
}

/** Everything as it is, with some new values. */
function changeOf(incident: StoredIncident, change: Partial<IncidentChange>): IncidentChange {
  const { revision, title, description, severity, lead, systems, data, personalData, times, awareAt, cause, causeUnknown, lessons, noCorrections } = incident;

  return { revision, title, description, severity, lead: lead && { personId: lead.personId, name: lead.name }, systems, data, personalData, times, awareAt, cause, causeUnknown, lessons, noCorrections, erasedTexts: 0, reason: null, ...change };
}

const MANY = 40;
const DAYS_BETWEEN = 9;
const STILL_OPEN = 3;
const KINDS = ['Service answered with errors', 'Key was in a public repository', 'Laptop was lost', 'Service was down after a release', 'File was sent to the wrong customer', 'Account of an engineer was taken over', 'Service was too slow to use', 'Data was deleted by mistake', 'Vendor lost customer data'];
const CAUSES = ['A rule was missing', 'The alert went to an old address', 'Nobody had tried it before', 'The vendor had an outage'];
const LEVELS = ['low', 'medium', 'medium', 'high', 'low'] as const;

/** A large company: many that are over, three that are open, and one deadline that has passed. */
export function addManyIncidents({ incidents }: Company, people: readonly Named[], systems: readonly string[], now: number) {
  for (let number = MANY - 1; number >= 0; number--) {
    const noticed = now - (number * DAYS_BETWEEN + 0.4) * DAY - (number === 1 ? 0 : (number * 37) % 600) * MINUTE;
    const lead = at(people, number * 11);
    const reporter = at(people, number * 17 + 3);
    const system = at(systems, number * 13);
    const isPersonal = number % 4 === 1;
    const id = incidents.report({ title: at(KINDS, number), description: 'Reported in the channel for security.', noticedAt: time(noticed), systems: [system], proofs: [] }, reporter.personId, { person: { subject: `subject-${reporter.personId}`, name: reporter.name }, at: noticed + 8 * MINUTE });
    const step = (minutes: number) => by('dana', noticed + minutes * MINUTE);

    if (number === 0) continue;

    incidents.assess(id, { revision: 1, incident: true, reason: 'It could reach customers', severity: at(LEVELS, number), lead, systems: [system], data: [], personalData: isPersonal ? 'YES' : 'NO' }, step(30));

    const { lead: offered, ...open } = incidents.find(id);

    incidents.incidents.set(id, { ...open, lead: offered && { ...offered, subject: `subject-${lead.personId}` } });

    if (number >= STILL_OPEN) finish(incidents, id, number, noticed);
  }
}

function finish(incidents: Company['incidents'], id: string, number: number, noticed: number) {
  const after = (minutes: number) => time(noticed + minutes * MINUTE);
  const isOutage = number % 3 === 0;
  const contained = 15 + ((number * 53) % 480);
  const times: IncidentTimes = { began: number % 5 === 0 ? null : after(-((number * 97) % 1_400)), noticed: after(0), contained: after(contained), stopped: isOutage ? after(-10) : null, restored: isOutage ? after(contained + 45) : null, dataLostSince: null };
  const step = (minutes: number) => by('dana', noticed + minutes * MINUTE);

  incidents.change(id, changeOf(incidents.find(id), { times, cause: at(CAUSES, number), lessons: 'The way to report worked. The first answer took too long.', noCorrections: 'It was corrected on the same day' }), step(contained + 60));

  for (const duty of incidents.find(id).personalData === 'YES' ? incidents.rules.duties.filter(({ inUse, when }) => inUse && (when.minSeverity === null || incidents.find(id).severity === 'high')) : [])
    incidents.notify(id, duty.id, { revision: incidents.find(id).revision, done: true, at: after(contained + 90), reason: null, proofs: [{ location: 'Mailbox of the security team', fileHash: null }] }, step(contained + 95));

  incidents.close(id, { revision: incidents.find(id).revision, reason: null }, { ...step(contained + 1_440), confirmedBy: PEOPLE.anna.name });
}
