import type { NamedLink, Owner, OwnerInput, PolicyDraft, PolicyDraftInput, PolicyRetirementView, PolicyTemplate, PolicyText, PolicyVersion } from '../../../src/model/api.gen.ts';
import { EMPTY_PLACE_PATTERN } from '../../../src/constant/register.ts';
import { addDays, addYear, toDay } from '../../../src/util/calendar.ts';
import { fillPlaces } from '../../../src/util/policy-places.ts';
import { fieldsOf, statementsOf } from '../../../src/util/policy-text.ts';
import { snapshotOf, type Moment } from './Book.ts';
import { POLICY_TEMPLATES } from './catalog.ts';
import { sha256 } from './ledger.ts';
import { asPerson, PEOPLE, type PersonId } from './people.ts';
import { Rejection, requireRule } from './rejection.ts';

const DAY = 86_400_000;

export type StoredDraft = Omit<PolicyDraft, 'emptyPlaces' | 'openQuestions' | 'changedStatements' | 'suggestMustRead' | 'mayApprove' | 'ownOnly' | 'blockedBy' | 'missingRole'>;
export type StoredPolicy = {
  readonly id: string;
  readonly versions: readonly PolicyVersion[];
  readonly draft: StoredDraft | null;
  readonly retirement: PolicyRetirementView | null;
  readonly readers: ReadonlySet<string>;
};
type Assign = (input: OwnerInput, before: Owner | null, by: string) => Owner;
/** The owner of the area gets a policy that names nobody. */
type AreaOwner = (text: PolicyText) => Owner;

export const EXAMPLE_FILE = '%PDF-1.4\n% An empty example file of Tinybarge\n';

/** What Tinybarge answered to the questions of the templates. */
const ANSWERS: Readonly<Record<string, string>> = {
  company: 'Tinybarge',
  'security owner role': 'co-founder',
  'engineering lead role': 'backend lead',
  'deputy security owner role': 'head of infrastructure',
  'password manager': '1Password',
  'ticket system': 'GitHub Issues',
  'security contact': 'the #security channel',
  'public security address': 'security@tinybarge.example'
};
const NUMBER_PLACE = /interval|period|time|notice|limit|score/;

/** A text of the catalog with the answers of Tinybarge in its empty places. */
export function filled(text: string): string {
  return text.replace(EMPTY_PLACE_PATTERN, (_place, name: string) => ANSWERS[name] ?? (NUMBER_PLACE.test(name) ? '12' : name));
}

export function fillAll(value: unknown): unknown {
  if (typeof value === 'string') return filled(value);
  if (Array.isArray(value)) return value.map(fillAll);
  if (typeof value !== 'object' || value === null) return value;

  return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, fillAll(item)]));
}

/** Policies of the example with drafts and versions. */
export class PolicyBook {
  private readonly policies = new Map<string, StoredPolicy>();
  private readonly next: () => number;
  private readonly assign: Assign;
  private readonly areaOwner: AreaOwner;

  constructor(next: () => number, assign: Assign, areaOwner: AreaOwner) {
    this.next = next;
    this.assign = assign;
    this.areaOwner = areaOwner;
  }

  snapshot(): () => void {
    return snapshotOf(this.policies);
  }

  all(): readonly StoredPolicy[] {
    return [...this.policies.values()];
  }

  find(id: string): StoredPolicy {
    const policy = this.policies.get(id);

    if (!policy) throw new Rejection(404, 'POLICY_NOT_FOUND', 'There is no policy with this ID');

    return policy;
  }

  /** A draft with everything that is known. Without a blank it waits for its approval at once. */
  createUsual({ id, text }: PolicyTemplate, known: Readonly<Record<string, string>>, moment: Moment): NamedLink {
    const today = toDay(moment.at);
    const filled = fillPlaces(text, known);

    this.policies.set(id, { id, versions: [], draft: this.draft({ revision: 0, text: filled, owner: null, changeSummary: 'First version', effectiveFrom: today, reviewBy: addYear(today) }, null, moment), retirement: null, readers: new Set() });
    this.submitComplete(id);

    return { id, name: text.title };
  }

  /** Fills all drafts at once, and gives those that wait for their approval now. */
  fillBlanks(values: Readonly<Record<string, string>>, moment: Moment): readonly NamedLink[] {
    const open = this.all().filter(({ draft }) => draft !== null && draft.state === 'EDITING' && blankNamesIn(draft.text).some((name) => values[name]));

    return open.flatMap((policy) => {
      const { draft } = policy;

      this.set(policy, { draft: this.draft({ ...draft!, text: fillPlaces(draft!.text, values) }, draft, moment) });

      return this.submitComplete(policy.id) ? [{ id: policy.id, name: draft!.text.title }] : [];
    });
  }

  private submitComplete(id: string): boolean {
    const { draft } = this.find(id);

    if (!draft || emptyPlaces(draft).length > 0) return false;

    this.submit(id, draft.revision);

    return true;
  }

  create({ text, owner }: { readonly text: PolicyText; readonly owner: OwnerInput | null }, moment: Moment): string {
    const template = POLICY_TEMPLATES.find((item) => item.text.topics.some((topic) => text.topics.includes(topic)));
    const base = template && !this.policies.has(template.id) ? template.id : text.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');
    const id = this.policies.has(base) ? `${base}-2` : base;
    const today = toDay(moment.at);
    const draft = this.draft({ revision: 0, text, owner, changeSummary: '', effectiveFrom: today, reviewBy: addYear(today) }, null, moment);

    this.policies.set(id, { id, versions: [], draft, retirement: null, readers: new Set() });

    return id;
  }

  save(id: string, input: PolicyDraftInput, moment: Moment) {
    const policy = this.find(id);

    if ((policy.draft?.revision ?? 0) !== input.revision) throw new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed the draft in the meantime. Load it again');

    this.set(policy, { draft: this.draft(input, policy.draft, moment) });
  }

  discard(id: string) {
    const policy = this.find(id);

    if (policy.versions.length === 0) this.policies.delete(id);
    else this.set(policy, { draft: null });
  }

  submit(id: string, revision: number) {
    const draft = this.draftOf(id, revision);

    requireRule(emptyPlaces(draft).length === 0, 'The text still has empty places');
    this.set(this.find(id), { draft: { ...draft, state: 'WAITING_FOR_APPROVAL', revision: revision + 1 } });
  }

  sendBack(id: string, revision: number, comment: string) {
    this.set(this.find(id), { draft: { ...this.draftOf(id, revision), state: 'EDITING', returnComment: comment, revision: revision + 1 } });
  }

  approve(id: string, revision: number, selfApprovalReason: string | null, mustRead: boolean, { person, at }: Moment) {
    const policy = this.find(id);
    const draft = this.draftOf(id, revision);
    const own = draft.authors.some((author) => author.subject === person.subject);

    if (own && !selfApprovalReason) throw new Rejection(400, 'SELF_APPROVAL_REASON_REQUIRED', 'Say why nobody else approves it');

    const { text, owner, changeSummary, effectiveFrom, reviewBy, authors } = draft;
    const version = policy.versions.length + 1;
    const approved = { policyId: id, version, text, owner: owner ?? this.areaOwner(text), changeSummary, effectiveFrom, reviewBy, authors, approver: person, selfApprovalReason, mustRead, approvedAt: new Date(at).toISOString(), sequence: this.next(), hash: sha256(`${id}/${version}`) };

    this.set(policy, { draft: null, versions: [approved, ...policy.versions], readers: mustRead ? new Set() : policy.readers });
  }

  review(id: string, version: number, reviewBy: string) {
    const policy = this.find(id);

    this.set(policy, { versions: policy.versions.map((item) => (item.version === version ? { ...item, reviewBy } : item)) });
  }

  retire(id: string, version: number, reason: string, { person, at }: Moment) {
    this.set(this.find(id), { draft: null, retirement: { version, reason, retiredBy: person, retiredAt: new Date(at).toISOString() } });
  }

  confirm(id: string, subject: string) {
    const policy = this.find(id);

    this.set(policy, { readers: new Set([...policy.readers, subject]) });
  }

  fill(now: number) {
    const publish = (id: string, owner: PersonId, author: PersonId, daysAgo: number, reviewDays = 365, readers: readonly PersonId[] = [], text = this.template(id)) => {
      const at = now - daysAgo * DAY;
      const day = toDay(at);
      const earlier = this.policies.get(id);
      const version = (earlier?.versions.length ?? 0) + 1;
      const approver = asPerson(PEOPLE.anna);
      const approved: PolicyVersion = { policyId: id, version, text, owner: ownerOf(owner), changeSummary: version === 1 ? 'First version' : 'Access ends within a day after somebody leaves', effectiveFrom: day, reviewBy: addDays(day, reviewDays), authors: [asPerson(PEOPLE[author])], approver, selfApprovalReason: null, approvedAt: new Date(at).toISOString(), mustRead: true, sequence: this.next(), hash: sha256(`${id}/${version}`) };

      this.policies.set(id, { id, versions: [approved, ...(earlier?.versions ?? [])], draft: null, retirement: null, readers: new Set(readers.map((person) => PEOPLE[person].subject)) });
    };
    const access = this.template('access-control');

    publish('information-security', 'dana', 'dana', 350, 335, ['theo', 'anna']);
    publish('access-control', 'dana', 'dana', 300, 365, ['theo', 'anna'], changeRule(access, 0));
    publish('access-control', 'dana', 'dana', 30, 365, [], withHowTo(access));
    publish('acceptable-use', 'dana', 'dana', 60, 365, ['theo', 'sofia']);
    publish('incident-response', 'mira', 'dana', 100, 365, ['dana'], incidentFile());
    publish('change-and-development', 'mira', 'dana', 200, 365, ['theo']);

    const change = { person: asPerson(PEOPLE.dana), at: now - 2 * DAY };
    const day = toDay(now);

    this.save('change-and-development', { revision: 0, text: changeRule(this.template('change-and-development'), 1), owner: { personId: 'mira', name: PEOPLE.mira.name }, changeSummary: 'A security scan before every release', effectiveFrom: addDays(day, 3), reviewBy: addDays(day, 360) }, change);
    this.submit('change-and-development', 1);
  }

  private template(id: string): PolicyText {
    return fillAll(POLICY_TEMPLATES.find((item) => item.id === id)!.text) as PolicyText;
  }

  private draft(input: PolicyDraftInput, before: StoredDraft | null, { person, at }: Moment): StoredDraft {
    const authors = before?.authors ?? [];
    const known = authors.some((author) => author.subject === person.subject);

    return { ...input, owner: input.owner && this.assign(input.owner, before?.owner ?? null, person.subject), revision: input.revision + 1, authors: known ? authors : [...authors, person], state: 'EDITING', returnComment: before?.returnComment ?? null, updatedAt: new Date(at).toISOString() };
  }

  private draftOf(id: string, revision: number): StoredDraft {
    const { draft } = this.find(id);

    if (!draft) throw new Rejection(404, 'DRAFT_NOT_FOUND', 'The policy has no draft');
    if (draft.revision !== revision) throw new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed the draft in the meantime. Load it again');

    return draft;
  }

  private set(policy: StoredPolicy, change: Partial<StoredPolicy>) {
    this.policies.set(policy.id, { ...policy, ...change });
  }
}

/** Each name once, in the order of the text. */
export function blankNamesIn(text: PolicyText): readonly string[] {
  return [...new Set(fieldsOf(text).flatMap(({ value }) => [...value.matchAll(EMPTY_PLACE_PATTERN)].map(([, name = '']) => name)))];
}

export function emptyPlaces({ text, changeSummary }: Pick<StoredDraft, 'text' | 'changeSummary'>): readonly string[] {
  const places = fieldsOf(text).flatMap(({ where, value }) => [...value.matchAll(/\[\[[^\]]*\]\]/g)].map(([place]) => `${where}: ${place}`));

  return [...places, ...(changeSummary.trim() === '' ? ['changeSummary'] : [])];
}

function ownerOf(id: PersonId): Owner {
  return { personId: id, subject: PEOPLE[id].subject, name: PEOPLE[id].name };
}

/** An earlier or later wording of one rule, so that versions differ. */
function changeRule(text: PolicyText, index: number): PolicyText {
  const target = statementsOf(text.body)[index]!.id;

  return mapStatements(text, (statement) => (statement.id === target ? { ...statement, text: `${statement.text} A security scan must pass too.` } : statement));
}

function withHowTo(text: PolicyText): PolicyText {
  const review = statementsOf(text.body).find(({ controls }) => controls.includes('task.access-review'));

  return mapStatements(text, (statement) =>
    statement.id === review?.id ? { ...statement, howTo: { title: 'Check of access', location: 'https://github.com/tinybarge/runbooks/access.md', version: '4 steps', checkedOn: '2026-11-03' } } : statement
  );
}

type Statement = ReturnType<typeof statementsOf>[number];

function mapStatements(text: PolicyText, change: (statement: Statement) => Statement): PolicyText {
  if (text.body.format !== 'RULES') return text;

  return { ...text, body: { ...text.body, sections: text.body.sections.map((section) => ({ ...section, statements: section.statements.map(change) })) } };
}

/** A file of the company. Two answers are found in it, and nobody has confirmed them. */
function incidentFile(): PolicyText {
  return {
    topics: ['incident-response'],
    answers: [],
    audience: 'EVERYBODY',
    title: 'Incidents',
    purpose: 'What we do when something goes wrong',
    scope: 'Everybody at Tinybarge',
    body: { format: 'FILE', name: 'Incidents.pdf', mediaType: 'application/pdf', size: EXAMPLE_FILE.length, documentHash: sha256(EXAMPLE_FILE) }
  };
}
