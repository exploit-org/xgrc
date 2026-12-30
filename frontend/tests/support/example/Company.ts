import type {
  AreaId,
  AssetEvent,
  AssetRecordInput,
  AssetsInput,
  Computer,
  Decision,
  DecisionChange,
  Finding,
  LinkDraft,
  LinkDraftInput,
  RemovedDrafts,
  SentLinks,
  LinkInput,
  LinkOrigin,
  SuggestedLinksInput,
  MethodChange,
  ControlOwnerInput,
  DataChange,
  NewComputer,
  NewData,
  NewDecision,
  NewRisk,
  NewSystem,
  NewTask,
  NewVendor,
  Owner,
  OwnerInput,
  Person,
  ProofInput,
  Repair,
  RiskChange,
  RiskState,
  ScopeChange,
  SystemChange,
  SystemImpact,
  OutageAnswer,
  SystemState,
  Task,
  TaskChange,
  TaskCheckInput,
  TaskCompletion,
  TaskCompletionInput,
  VendorAgreementInput,
  VendorAssuranceInput,
  VendorChange,
  VendorState,
  Waiting
} from '../../../src/model/api.gen.ts';
import { addDays, addMonths, toDay } from '../../../src/util/calendar.ts';
import { ApprovalBook } from './ApprovalBook.ts';
import { AreaBook } from './AreaBook.ts';
import { Book, snapshotOf, type Moment } from './Book.ts';
import { Contents } from './Contents.ts';
import { IncidentBook } from './IncidentBook.ts';
import { ReviewBook } from './ReviewBook.ts';
import { BLANKS, CONTROLS, controlOf, DATA_TEMPLATES, FRAMEWORKS, METHOD, protectionsOf, TASK_TEMPLATES, type Framework, type StoredMethod } from './catalog.ts';
import * as data from './data.ts';
import { raterOf } from '../../../src/util/rating.ts';
import { commonStart } from '../../../src/util/asset.ts';
import { ALONE, asPerson, PEOPLE, type ExamplePerson, type PersonId } from './people.ts';
import { PeopleBook } from './PeopleBook.ts';
import { PolicyBook } from './PolicyBook.ts';
import { Rejection, requireRule } from './rejection.ts';
import { LEFT_DAYS_AGO, STAFF } from './staff.ts';

export const DAY = 86_400_000;
export const HOUR = 3_600_000;

export type StoredAsset = data.AssetData & {
  readonly revision: number;
  readonly separate: boolean;
  readonly retired: boolean;
  readonly note: string | null;
  readonly ownOwner: Owner | null;
  readonly events: readonly AssetEvent[];
};
export type StoredCompletion = Omit<TaskCompletion, 'result' | 'proofs' | 'restores'> & { readonly restores: TaskCompletionInput['restores']; readonly result: string; readonly proofs: readonly ProofInput[] };
export type StoredTask = Omit<Task, 'id' | 'state' | 'mayComplete' | 'session' | 'waiting' | 'incident' | 'completion'> & { readonly incidentId: string | null; readonly completion: StoredCompletion | null; readonly completions: readonly StoredCompletion[] };
export type StoredPerson = { readonly id: string; readonly name: string; readonly email: string | null; readonly roles: ExamplePerson['roles']; readonly subject: string | null; readonly active: boolean; readonly leftOn: string | null; readonly erased: boolean; readonly engineer: boolean; readonly githubName: string | null };
export type DataState = { readonly revision: number; readonly name: string; readonly description: string | null; readonly dataClass: string; readonly personal: boolean; readonly owner: Owner | null; readonly closed: boolean };
/** @property key the framework and the requirement */
export type StoredLink = LinkInput & { readonly origin: LinkOrigin; readonly key: string; readonly controlId: string; readonly by: string };
type StoredDraft = Omit<LinkDraft, 'frameworkName' | 'summary' | 'title' | 'waiting'> & { readonly closed: boolean };

const draftKey = ({ frameworkId, requirementId, controlId }: Pick<LinkDraft, 'frameworkId' | 'requirementId' | 'controlId'>) => `${frameworkId}/${requirementId ?? '-'}/${controlId}`;

/** Only one person, a company whose sources have just answered, or one that has worked for months. */
export type Content = 'nothing' | 'sources' | 'everything';

const NO_SCOPE: ScopeChange = { revision: 0, sections: [], exclusions: [], periodFrom: null, periodTo: null, inUse: false };
const PERIOD_DAYS = 180;

export type Repaired = { readonly finding: Finding; readonly repair: Repair };

/** Everything that people of the example wrote down. It keeps states and does not repeat the rules of the server. */
export class Company {
  readonly people = new Map<string, StoredPerson>();
  readonly book: PeopleBook;
  readonly assets = new Map<string, StoredAsset>();
  readonly systems = new Book<SystemState>('system');
  readonly vendors = new Book<VendorState>('vendor');
  readonly risks = new Book<RiskState>('risk');
  readonly data = new Book<DataState>('data');
  readonly controlOwners = new Map<string, { readonly revision: number; readonly owner: Owner | null }>();
  frameworks: readonly Framework[] = FRAMEWORKS;
  readonly tasks = new Map<string, StoredTask>();
  readonly decisions = new Map<string, Omit<Decision, 'controlTitle' | 'targetName' | 'overdue' | 'waiting'>>();
  readonly computers = new Map<string, Computer>();
  private readonly lastHolders = new Map<string, string>();
  readonly areas = new AreaBook();
  readonly policies: PolicyBook;
  readonly approvals: ApprovalBook;
  readonly contents = new Contents();
  readonly incidents = new IncidentBook(this);
  readonly reviews = new ReviewBook(this);
  readonly scopes = new Map<string, ScopeChange>();
  readonly links = new Map<string, StoredLink>();
  readonly hasApplication: boolean;
  readonly linkDrafts = new Map<string, StoredDraft>();
  /** Findings that somebody says are fixed. */
  readonly checking = new Set<string>();
  /** Findings that a source has seen repaired, as they were before. */
  readonly repaired = new Map<string, Repaired>();
  /** What waits for a second person, by the thing that it is about. */
  readonly waiting = new Map<string, Waiting>();
  /** What became of the proposals that are not waiting any more. */
  readonly answers = new Map<string, 'CONFIRMED' | 'REFUSED' | 'WITHDRAWN'>();
  readonly asked = new Map<string, { readonly reason: string; readonly until: string | null; readonly by: Person }>();
  /** Who said last how important a system is. */
  readonly answeredBy = new Map<string, string>();
  /** The last day of each auditor, and who gave it. */
  readonly auditors = new Map<string, { readonly until: string | null; readonly by: string; readonly at: string }>();
  readonly vendorKinds = new Map<string, string>();
  readonly riskTemplates = new Map<string, string>();
  /** Companies that somebody has called no vendor. */
  readonly ignoredVendors = new Set<string>();
  method: StoredMethod = { ...METHOD, revision: 0, decider: null };
  approval: { readonly frameworkId: string; readonly digest: string; readonly by: Moment } | null = null;
  private sequence = 1203;

  constructor(now: number, content: Content) {
    this.hasApplication = content === 'everything';

    const known = content !== 'nothing' ? Object.values<ExamplePerson>(PEOPLE) : [{ ...PEOPLE.dana, roles: ALONE }];

    known.forEach(({ id, name, email, roles, subject, active }) => {
      const daysAgo = LEFT_DAYS_AGO[id as PersonId];

      this.people.set(id, { id, name, email, roles, subject, active, leftOn: daysAgo === undefined ? null : addDays(toDay(now), -daysAgo), erased: false, engineer: id === 'theo' || id === 'mira', githubName: id === 'theo' ? 'tbrandt' : null });
    });
    this.book = new PeopleBook(this.people, now);
    this.policies = new PolicyBook(() => this.sequence++, (input, before, by) => this.owner(input, before, by), ({ topics }) => this.areas.ownerOf(areaOfTopics(topics))!);
    this.approvals = new ApprovalBook(this.policies);

    const byXgrc: Moment = { person: { subject: '', name: 'XGRC' }, at: now - 83 * DAY };

    DATA_TEMPLATES.forEach(({ id, ...kind }) => this.data.add(id, { ...kind, revision: 0, owner: null, closed: false }, byXgrc));

    if (content !== 'nothing') this.hire(now);
    if (content === 'everything') this.fill(now);
    if (content === 'sources') data.ASSETS.filter(({ state }) => state !== 'GONE').forEach((asset) => this.addAsset({ ...asset, systemId: null, state: 'NEW', foundDaysAgo: 1 }, now));
  }

  /** Who accepts high risks. While the method names nobody, it is the owner of the area. */
  get decider(): Owner | null {
    return this.method.decider ?? this.areas.ownerOf('decisions');
  }

  /** What the drafts of the templates need no question for. */
  knownBlanks(): Readonly<Record<string, string>> {
    return Object.fromEntries(BLANKS.flatMap(({ name, fill, area }) => (fill === 'company_name' ? [[name, data.ORGANIZATION]] : fill === 'owner_name' && this.areas.ownerOf(area!) ? [[name, this.areas.ownerOf(area!)!.name]] : [])));
  }

  /** Everything as it is now, and a way back to it. */
  snapshot(): () => void {
    const { method, approval, sequence } = this;
    const maps = [this.people, this.assets, this.tasks, this.decisions, this.computers, this.scopes, this.links, this.linkDrafts, this.vendorKinds, this.riskTemplates, this.answeredBy, this.controlOwners] as readonly Map<unknown, unknown>[];
    const undo = [...maps.map(snapshotOf), this.systems.snapshot(), this.vendors.snapshot(), this.risks.snapshot(), this.policies.snapshot(), this.book.snapshot(), this.data.snapshot(), this.areas.snapshot(), this.contents.snapshot(), this.incidents.snapshot(), this.reviews.snapshot()];

    return () => {
      undo.forEach((back) => back());
      Object.assign(this, { method, approval, sequence });
    };
  }

  addAsset(asset: data.AssetData, now: number) {
    const at = new Date(now - asset.foundDaysAgo * DAY).toISOString();
    const [source = ''] = Object.keys(asset.seen);
    const events: AssetEvent[] = [{ at, kind: 'FOUND', detail: null, by: source }];

    if (asset.systemId && this.systems.has(asset.systemId)) {
      const { name, rules } = this.systems.get(asset.systemId);
      const byRule = rules.some(({ value }) => asset.name.startsWith(value));

      events.unshift({ at, kind: 'SORTED', detail: name, by: byRule ? null : PEOPLE.dana.name });
    }


    if (asset.state === 'GONE') events.unshift({ at: new Date(now - 6 * DAY).toISOString(), kind: 'GONE', detail: null, by: source });

    this.assets.set(asset.id, { ...asset, revision: 0, separate: false, retired: false, note: null, ownOwner: null, events });
  }

  /** Assigning yourself counts at once. Anybody else has to accept first. */
  owner({ personId, name }: OwnerInput, before: Owner | null, by: string): Owner {
    const person = personId ? this.people.get(personId) : undefined;

    if (!person) return { personId: null, subject: null, name };
    if (before?.personId === person.id) return before;

    return { personId: person.id, subject: person.subject === by ? by : null, name: person.name };
  }

  /** What the answers gave at that time comes a moment later, when they are stored. */
  private override(input: NewSystem['override'], before: SystemState['override']): SystemState['override'] {
    const isSame = before !== null && input !== null && before.reason === input.reason && before.importance === input.importance;

    return isSame ? before : input && { ...input, calculated: 'NOT_RATED' };
  }

  createSystem({ assetIds, keepAdding, owner, operator, impact, reason: _reason, ...input }: NewSystem, moment: Moment): string {
    const id = this.systems.freeId(input.name);

    requireRule(input.name.trim() !== '', 'name is empty');
    this.answeredBy.set(id, moment.person.subject);
    this.systems.add(id, { ...input, impact: this.impact(impact, null, false, moment), override: this.override(input.override, null), owner: this.optional(owner, null, moment.person.subject), operator: this.optional(operator, null, moment.person.subject), rules: [], closed: false, revision: 1, ...this.recorded(moment) }, moment);

    if (assetIds.length > 0) this.addAssets(id, { revision: 1, assetIds, keepAdding }, moment);

    return id;
  }

  changeSystem(id: string, { owner, operator, impact, confirmImpact, reason: _reason, ...change }: SystemChange, moment: Moment) {
    const before = this.systems.get(id);
    const answers = this.impact(impact, before.impact, confirmImpact, moment);
    const isAnswer = JSON.stringify([before.data, before.impact, before.override]) !== JSON.stringify([change.data, answers, change.override]);

    if (isAnswer) this.answeredBy.set(id, moment.person.subject);

    this.systems.change(id, change.revision, { ...before, ...change, impact: answers, override: this.override(change.override, before.override), owner: this.optional(owner, before.owner, moment.person.subject), operator: this.optional(operator, before.operator, moment.person.subject), revision: change.revision + 1, ...this.recorded(moment) }, moment);
  }

  /** The same answers stay as they are, unless somebody says that they are still right. */
  private impact(input: OutageAnswer | null, before: SystemImpact | null, confirmed: boolean, moment: Moment): SystemImpact | null {
    if (input === null) return null;

    requireRule(input.rtoMinutes <= input.mtdMinutes, 'It must be back before the serious harm');

    const isSame = before !== null && (Object.keys(input) as (keyof OutageAnswer)[]).every((field) => input[field] === before[field]);

    return isSame && !confirmed ? before : { ...input, answeredBy: moment.person, answeredAt: new Date(moment.at).toISOString(), current: true };
  }

  /** An asset that belongs to another system moves. */
  addAssets(id: string, { revision, assetIds, keepAdding }: AssetsInput, moment: Moment) {
    const before = this.systems.get(id);
    const names = assetIds.map((assetId) => this.asset(assetId).name);
    const start = keepAdding ? commonStart(names) : '';
    const rules = start && !before.rules.some((rule) => rule.value === start) ? [...before.rules, { kind: 'NAME_PREFIX' as const, sourceId: null, value: start }] : before.rules;

    this.systems.change(id, revision, { ...before, rules, revision: revision + 1, ...this.recorded(moment) }, moment);
    assetIds.forEach((assetId) => this.moveAsset(this.asset(assetId), id, moment));
  }

  recordAsset(id: string, { separate, retired, note, owner }: AssetRecordInput, moment: Moment) {
    const asset = this.asset(id);
    const at = new Date(moment.at).toISOString();
    const events = [
      ...(retired && !asset.retired ? [{ at, kind: 'RETIRED' as const, detail: note, by: moment.person.name }] : []),
      ...(separate && !asset.separate ? [{ at, kind: 'SEPARATED' as const, detail: note, by: moment.person.name }] : []),
      ...asset.events
    ];

    this.assets.set(id, { ...asset, separate, retired, note, ownOwner: this.optional(owner, asset.ownOwner, moment.person.subject), events, revision: asset.revision + 1, state: retired ? 'RETIRED' : 'IN_USE' });
  }

  createVendor({ approve, owner, ...input }: NewVendor, moment: Moment): string {
    this.checkReports(input.assurances, moment);

    const id = this.vendors.freeId(input.name);

    this.vendors.add(id, { ...input, ...this.documents(input), override: this.override(input.override, null), ...this.approved(approve, moment), owner: this.optional(owner, null, moment.person.subject), review: null, exit: null, revision: 1, ...this.recorded(moment) }, moment);

    return id;
  }

  changeVendor(id: string, { approve, newReview, owner, reason: _reason, ...change }: VendorChange, moment: Moment) {
    this.checkReports(change.assurances, moment);
    requireRule(change.exit === null || change.exit.notes.trim() !== '', 'exit.notes is empty');

    const before = this.vendors.get(id);
    const review = newReview ? { ...newReview, reviewedBy: moment.person, reviewedAt: new Date(moment.at).toISOString() } : before.review;
    const approval = before.approvedBy ? { approvedBy: before.approvedBy, approvedAt: before.approvedAt } : this.approved(approve, moment);
    const state = { ...change, ...this.documents(change), override: this.override(change.override, before.override), ...approval, owner: this.optional(owner, before.owner, moment.person.subject), review, revision: change.revision + 1, ...this.recorded(moment) };

    this.vendors.change(id, change.revision, state, moment);
  }

  /** A document that is stored here is a file, and the others are only a place. */
  private documents({ agreement, assurances }: { readonly agreement: VendorAgreementInput | null; readonly assurances: readonly VendorAssuranceInput[] }): Pick<VendorState, 'agreement' | 'assurances'> {
    const file = (hash: string | null) => {
      this.contents.keep(hash);

      return hash === null ? null : this.contents.file(hash);
    };
    const toAgreement = ({ fileHash, ...rest }: VendorAgreementInput) => ({ ...rest, file: file(fileHash) });

    return {
      agreement: agreement && toAgreement(agreement),
      assurances: assurances.map(({ proof: { fileHash, ...place }, ...assurance }) => ({ ...assurance, proof: { ...place, file: file(fileHash) } }))
    };
  }

  createRisk({ template, ...input }: NewRisk, moment: Moment): string {
    const id = this.risks.freeId(template ?? input.title);

    if (template) this.riskTemplates.set(id, template);

    this.risks.add(id, this.riskState({ ...input, rated: true, closed: false, revision: 0 }, null, moment), moment);

    return id;
  }

  changeRisk(id: string, { changeReason: _reason, ...change }: RiskChange, moment: Moment) {
    const state = this.riskState(change, this.risks.get(id), moment);
    const accepts = state.acceptance !== null && state.acceptance !== this.risks.get(id).acceptance;

    if (accepts) requireRule((raterOf(this.risks.history(id)) === moment.person.name) === (state.acceptance?.exceptionReason !== null), 'A reason is needed exactly when the same person has rated the risk');

    this.risks.change(id, change.revision, state, moment);
  }

  changeMethod({ revision, decider, classes, replacedClasses, reason: _reason, ...change }: MethodChange, moment: Moment) {
    if (revision !== this.method.revision) throw new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed it in the meantime. Load it again');

    requireRule(decider !== null || this.areas.ownerOf('decisions') !== null, 'Say who decides about risks above the limit');
    requireRule(isInOrder(change.dueDays), 'Something more dangerous cannot have more days');

    // The method itself names who decides, so nobody has to accept it.
    const subject = this.people.get(decider?.personId ?? '')?.subject ?? null;
    const kept = classes.map((item) => ({ ...item, id: item.id ?? this.freeClassId(item.name) }));
    const inUse = this.data.all().filter(({ state }) => !state.closed && !kept.some((item) => item.id === state.dataClass));

    for (const { id, state } of inUse) {
      const by = replacedClasses.find((item) => item.id === state.dataClass)?.by;

      requireRule(by !== undefined && kept.some((item) => item.id === by), 'Say which class the data of the removed one gets');
      this.data.change(id, state.revision, { ...state, dataClass: by!, revision: state.revision + 1 }, moment);
    }

    this.method = { ...change, classes: kept, decider: decider && { ...decider, subject }, revision: revision + 1 };
  }

  createData({ owner, ...input }: NewData, moment: Moment): string {
    const id = this.data.freeId(input.name);

    requireRule(input.name.trim() !== '', 'name is empty');
    this.data.add(id, { ...input, owner: this.optional(owner, null, moment.person.subject), closed: false, revision: 1 }, moment);

    return id;
  }

  changeData(id: string, { owner, replacedBy, reason: _reason, ...change }: DataChange, moment: Moment) {
    const before = this.data.get(id);
    const isUsed = [this.systems, this.vendors].some((book) => (book as Book<SystemState>).all().some(({ state }) => state.data.includes(id)));

    requireRule(!change.closed || !isUsed || replacedBy !== null, 'Say which data systems and vendors have instead');
    this.data.change(id, change.revision, { ...change, owner: this.optional(owner, before.owner, moment.person.subject), revision: change.revision + 1 }, moment);

    if (change.closed && replacedBy) this.replaceData(id, replacedBy, moment);
  }

  /** Everything that had the closed kind of data has the other one now. */
  private replaceData(id: string, by: string, moment: Moment) {
    for (const book of [this.systems, this.vendors])
      for (const item of (book as Book<SystemState>).all().filter(({ state }) => state.data.includes(id))) {
        const data = [...new Set(item.state.data.map((kind) => (kind === id ? by : kind)))];

        (book as Book<SystemState>).change(item.id, item.state.revision, { ...item.state, data, revision: item.state.revision + 1, ...this.recorded(moment) }, moment);
      }
  }

  changeControlOwner(id: string, { revision, owner }: ControlOwnerInput, moment: Moment) {
    const before = this.controlOwners.get(id) ?? { revision: 0, owner: null };

    if (before.revision !== revision) throw new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed it in the meantime. Load it again');

    this.controlOwners.set(id, { revision: revision + 1, owner: this.optional(owner, before.owner, moment.person.subject) });
  }

  /** Something may have nobody. */
  private optional(owner: OwnerInput | null, before: Owner | null, by: string): Owner | null {
    return owner && this.owner(owner, before, by);
  }

  private freeClassId(name: string): string {
    return `${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')}-${this.sequence++}`;
  }

  createTask({ owner, ...input }: NewTask, moment: Moment): string {
    this.tasks.set(input.topic, { ...input, owner: this.optional(owner, null, moment.person.subject), completion: null, closed: false, revision: 1, incidentId: null, completions: [] });

    return input.topic;
  }

  changeTask(id: string, { revision, owner, reason: _reason, ...change }: TaskChange, moment: Moment) {
    const task = this.task(id, revision);

    this.tasks.set(id, { ...task, ...change, owner: this.optional(owner, task.owner, moment.person.subject), revision: revision + 1 });
  }

  completeTask(id: string, { revision, result, proofs, nextBy, checkOn, restores }: TaskCompletionInput, moment: Moment) {
    const task = this.task(id, revision);
    const completion = { doneBy: moment.person, doneAt: new Date(moment.at).toISOString(), result, proofs, checkOn, checked: null, restores };

    this.contents.use(proofs);

    this.tasks.set(id, { ...task, completion, completions: [completion, ...task.completions], dueBy: nextBy ?? task.dueBy, revision: revision + 1 });
  }

  /** When it did not work, something else has to follow first. */
  checkTask(id: string, { revision, worked }: TaskCheckInput, moment: Moment) {
    const task = this.task(id, revision);
    const { completion } = task;
    const since = [...this.tasks.values()].filter((other) => other.incidentId === task.incidentId && other.completion === null);

    if (!completion) throw new Rejection(409, 'TASK_NOT_DONE', 'Nobody has done it yet');
    if (worked && completion.checkOn !== null && completion.checkOn > toDay(moment.at)) throw new Rejection(400, 'REGISTER_RULE_BROKEN', 'It is too early to say that it worked');
    if (!worked && since.length === 0) throw new Rejection(409, 'CORRECTION_MISSING', 'The incident needs another correction first');

    const checked = { ...completion, checked: { worked, checkedBy: moment.person, checkedAt: new Date(moment.at).toISOString() } };

    this.tasks.set(id, { ...task, completion: checked, completions: [checked, ...task.completions.slice(1)], revision: revision + 1 });
  }

  decide(input: NewDecision, moment: Moment): string {
    const id = `d-${this.sequence++}`;

    controlOf(input.controlId);
    requireRule(input.reason.trim() !== '', 'reason is empty');
    this.decisions.set(id, { ...input, id, revision: 1, closed: false, recordedBy: moment.person, recordedAt: new Date(moment.at).toISOString(), confirmedBy: moment.confirmedBy ?? null });

    return id;
  }

  changeDecision(id: string, { revision, ...change }: DecisionChange, moment: Moment) {
    const decision = this.decisions.get(id);

    if (!decision) throw new Rejection(404, 'DECISION_NOT_FOUND', 'There is no such decision');
    if (decision.revision !== revision) throw new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed it in the meantime. Load it again');

    this.decisions.set(id, { ...decision, ...change, revision: revision + 1, recordedBy: moment.person, recordedAt: new Date(moment.at).toISOString(), confirmedBy: moment.confirmedBy ?? null });
  }

  saveComputer(id: string | null, { holderId, revision = 0, ...input }: NewComputer & { readonly revision?: number }, moment: Moment): string {
    const own = id ?? `pc-${this.sequence}`;
    const before = id ? this.computers.get(id) : undefined;
    const last = this.lastHolders.get(own);

    if (before && before.revision !== revision) throw new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed it in the meantime. Load it again');

    requireRule(!before?.holder || before.holder.personId === holderId || input.returnedOn !== null, 'First record that the computer came back');
    requireRule(!before?.returnedOn || before.wipedOn !== null || input.returnedOn !== null || holderId === last, 'First record that the computer was wiped');
    requireRule(holderId === null || (input.returnedOn === null && input.wipedOn === null), 'Somebody has it, so it did not come back');
    requireRule((holderId === null) === (input.issuedOn === null), 'A holder and the day belong together');

    const person = holderId === null ? null : (this.people.get(holderId) ?? null);

    requireRule(holderId === null || person !== null, 'There is no such person');

    if (holderId) this.lastHolders.set(own, holderId);

    this.computers.set(own, { ...input, id: own, holder: person && { personId: person.id, subject: person.subject, name: person.name }, holderWorksHere: person?.active ?? true, revision: revision + 1, ...this.recorded(moment) });

    return own;
  }

  changeScope(frameworkId: string, { reason: _reason, ...change }: ScopeChange) {
    if (this.scope(frameworkId).revision !== change.revision) throw new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed it in the meantime. Load it again');

    this.scopes.set(frameworkId, { ...change, revision: change.revision + 1 });
  }

  scope(frameworkId: string): ScopeChange {
    return this.scopes.get(frameworkId) ?? { ...NO_SCOPE, inUse: this.frameworks.find(({ id }) => id === frameworkId)?.startsInUse ?? false };
  }

  isOff(link: string): boolean {
    return this.links.get(`${link}/ready`)?.linked === false;
  }

  changeLink(key: string, controlId: string, input: LinkInput, moment: Moment, origin: LinkOrigin = 'PERSON') {
    const id = `${key}/${controlId}${input.ready ? '/ready' : ''}`;
    const before = this.links.get(id);
    const seen = before && (before.ready || before.linked) ? before.revision : 0;

    if (seen !== input.revision) throw new Rejection(409, 'REVISION_OUTDATED', 'The link was changed in the meantime. Load it again');
    if (!input.ready && !input.linked && !before?.linked) throw new Rejection(400, 'RECORD_REFUSED', 'The company has no such link');

    this.links.set(id, { ...input, origin, revision: (before?.revision ?? 0) + 1, key, controlId, by: moment.person.name });

    if (!input.ready && input.linked) this.linkDrafts.delete(`${key}/${controlId}`);
  }

  takeSuggestions(controlId: string, { links, reason }: SuggestedLinksInput, moment: Moment) {
    requireRule(links.length > 0, 'Choose at least one requirement');

    for (const { frameworkId, requirementId, needed } of links) this.changeLink(`${frameworkId}/${requirementId}`, controlId, { ready: false, revision: 0, linked: true, needed, reason }, moment, 'NIST');
  }

  draftLink(frameworkId: string, requirementId: string, controlId: string, { revision, ...input }: LinkDraftInput, moment: Moment) {
    const id = `${frameworkId}/${requirementId}/${controlId}`;
    const before = this.linkDrafts.get(id);
    const own = this.links.get(id);

    if ((before && !before.closed ? before.revision : 0) !== revision) throw new Rejection(409, 'REVISION_OUTDATED', 'The link was changed in the meantime. Load it again');

    this.linkDrafts.set(id, { ...input, frameworkId, requirementId, controlId, origin: before?.origin ?? 'PERSON', person: moment.person.name, at: new Date(moment.at).toISOString(), revision: (before?.revision ?? 0) + 1, linkRevision: own?.linked ? own.revision : 0 });
  }

  /** What an AI has written in a chat, so that somebody finds it on the first visit. */
  suggestByAi(suggestions: readonly Pick<StoredDraft, 'frameworkId' | 'requirementId' | 'controlId' | 'needed' | 'reason'>[], person: string, at: string) {
    for (const item of suggestions) this.linkDrafts.set(draftKey(item), { ...item, origin: 'AI', person, at, revision: 1, linkRevision: 0, closed: false });
  }

  /** @return the drafts, or a refusal when one of them has changed */
  private openDrafts(wanted: readonly { readonly frameworkId: string; readonly requirementId: string | null; readonly controlId: string; readonly revision: number }[]): readonly StoredDraft[] {
    return wanted.map((item) => {
      const draft = this.linkDrafts.get(draftKey(item));

      if (!draft || draft.closed || draft.revision !== item.revision) throw new Rejection(409, 'REVISION_OUTDATED', 'One of the suggestions was changed in the meantime. Load them again');

      return draft;
    });
  }

  removeDrafts({ drafts }: RemovedDrafts) {
    for (const draft of this.openDrafts(drafts)) this.linkDrafts.set(draftKey(draft), { ...draft, revision: draft.revision + 1, closed: true });
  }

  sendDrafts({ links }: SentLinks, moment: Moment) {
    this.openDrafts(links);

    for (const { frameworkId, requirementId, controlId, needed, reason } of links) this.changeLink(`${frameworkId}/${requirementId}`, controlId, { ready: false, revision: 0, linked: true, needed, reason }, moment, 'AI');
  }

  /** The person answers whether they look after something. */
  answerOwnership(kind: string, id: string, accept: boolean, person: ExamplePerson, moment: Moment) {
    const owner = accept ? { personId: person.id, subject: person.subject, name: person.name } : { personId: 'dana', subject: null, name: PEOPLE.dana.name };

    if (kind === 'SYSTEM') {
      const state = this.systems.get(id);

      this.systems.change(id, state.revision, { ...state, owner, revision: state.revision + 1, ...this.recorded(moment) }, moment);
    }

    if (kind === 'TASK') this.tasks.set(id, { ...this.task(id), owner });
    if (kind === 'DATA') this.data.change(id, this.data.get(id).revision, { ...this.data.get(id), owner: accept ? owner : null, revision: this.data.get(id).revision + 1 }, moment);
    if (kind === 'CONTROL') this.controlOwners.set(id, { revision: (this.controlOwners.get(id)?.revision ?? 0) + 1, owner: accept ? owner : null });
    if (kind === 'ASSET') this.assets.set(id, { ...this.asset(id), ownOwner: accept ? owner : null });
    if (kind === 'OPERATOR') this.systems.change(id, this.systems.get(id).revision, { ...this.systems.get(id), operator: accept ? owner : null, revision: this.systems.get(id).revision + 1, ...this.recorded(moment) }, moment);
  }

  /** One thing goes to another person, who has to accept it. */
  offer(kind: string, id: string, to: string, moment: Moment) {
    const target = this.people.get(to);
    const book = { SYSTEM: this.systems, VENDOR: this.vendors, RISK: this.risks }[kind] as Book<SystemState> | undefined;

    if (!target) throw new Rejection(400, 'REFERENCE_NOT_FOUND', 'There is no such person');

    const owner = { personId: target.id, subject: null, name: target.name };

    if (book) book.change(id, book.get(id).revision, { ...book.get(id), owner, revision: book.get(id).revision + 1, ...this.recorded(moment) }, moment);
    else if (kind === 'ASSET') this.assets.set(id, { ...this.asset(id), ownOwner: owner });
    else this.tasks.set(id, { ...this.task(id), owner });
  }

  /** Everything of one person goes to another one. */
  handOver(from: string, to: string, moment: Moment) {
    const target = this.people.get(to);

    if (!target) throw new Rejection(400, 'REFERENCE_NOT_FOUND', 'There is no such person');

    const owner = { personId: target.id, subject: target.subject === moment.person.subject ? target.subject : null, name: target.name };

    for (const book of [this.systems, this.vendors, this.risks])
      for (const { id, state } of (book as Book<SystemState>).all().filter((item) => item.state.owner?.personId === from))
        (book as Book<SystemState>).change(id, state.revision, { ...state, owner, revision: state.revision + 1, ...this.recorded(moment) }, moment);

    for (const [id, task] of this.tasks) if (task.owner?.personId === from) this.tasks.set(id, { ...task, owner });
  }

  asset(id: string): StoredAsset {
    const asset = this.assets.get(id);

    if (!asset) throw new Rejection(404, 'ASSET_NOT_FOUND', 'There is no asset with this ID');

    return asset;
  }

  task(id: string, revision?: number): StoredTask {
    const task = this.tasks.get(id);

    if (!task) throw new Rejection(404, 'TASK_NOT_FOUND', 'There is no task with this ID');
    if (revision !== undefined && task.revision !== revision) throw new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed it in the meantime. Load it again');

    return task;
  }

  private checkReports(assurances: readonly VendorAssuranceInput[], { at }: Moment) {
    requireRule(assurances.every(({ kind, coversUntil }) => kind === 'ISO27001' || coversUntil <= toDay(at)), 'A report covers a period that has already ended');
  }

  private moveAsset(asset: StoredAsset, systemId: string, moment: Moment) {
    const { name } = this.systems.get(systemId);
    const event = { at: new Date(moment.at).toISOString(), kind: asset.systemId ? ('MOVED' as const) : ('SORTED' as const), detail: name, by: moment.person.name };

    this.assets.set(asset.id, { ...asset, systemId, state: asset.state === 'NEW' ? 'IN_USE' : (asset.state ?? 'IN_USE'), events: [event, ...asset.events] });
  }

  private riskState({ owner, acceptance, ...change }: RiskChange, before: RiskState | null, moment: Moment): RiskState {
    const { matrix, acceptable } = this.method;
    const rank = ({ likelihood, impact }: RiskState['level']) => matrix[likelihood]?.[impact] ?? 0;
    const needsAcceptance = change.treatment === 'ACCEPT' && rank(change.level) > acceptable;

    requireRule(rank(change.residual) <= rank(change.level), 'The remaining risk cannot be higher than the original one');
    requireRule(change.treatment !== 'ACCEPT' || rank(change.residual) === rank(change.level), 'Accepting a risk does not make it smaller');
    requireRule(needsAcceptance === (acceptance !== null), 'An acceptance is needed exactly when the company accepts a risk above its limit');
    requireRule(change.description.trim() !== '', 'description is empty');

    const planned = change.treatment === 'MITIGATE' || change.treatment === 'AVOID';

    requireRule(!planned || rank(change.level) <= acceptable || change.dueBy !== null, 'A risk above the limit needs a day until which it is done');
    requireRule(planned || change.dueBy === null, 'Only a plan has a day');
    requireRule((change.treatment === 'TRANSFER') === (change.transfer !== null), 'Say who carries the loss');
    requireRule((change.treatment === 'AVOID') === (change.avoidance !== null), 'Say what the company stops');

    const kept = before?.acceptance;
    const same = kept && acceptance && kept.reason === acceptance.reason && kept.until === acceptance.until;
    const accepted = same ? kept : acceptance && { ...acceptance, acceptedBy: moment.person };

    if (accepted && !same && this.decider?.subject !== moment.person.subject) throw new Rejection(403, 'ACCESS_DENIED', `Only ${this.decider?.name ?? 'the decider'} accepts high risks`);

    const { transfer } = change;
    const name = transfer?.vendorId ? this.vendors.get(transfer.vendorId).name : (transfer?.to ?? '');

    return { ...change, transfer: transfer && { name, vendorId: transfer.vendorId, reference: transfer.reference }, acceptance: accepted, owner: this.optional(owner, before?.owner ?? null, moment.person.subject), method: this.method.revision, revision: change.revision + 1, ...this.recorded(moment) };
  }

  private approved(approve: boolean, { person, at }: Moment) {
    return approve ? { approvedBy: person, approvedAt: new Date(at).toISOString() } : { approvedBy: null, approvedAt: null };
  }

  private recorded({ person, at }: Moment) {
    return { recordedBy: person, recordedAt: new Date(at).toISOString(), sequence: this.sequence++ };
  }

  private hire(now: number) {
    const today = toDay(now);

    STAFF.forEach(({ leftDaysAgo, erased = false, githubName = null, ...colleague }) =>
      this.people.set(colleague.id, { ...colleague, roles: [], subject: null, active: leftDaysAgo === undefined, leftOn: leftDaysAgo === undefined ? null : addDays(today, -leftDaysAgo), erased, engineer: false, githubName })
    );
    this.book.fill(PEOPLE.dana.name);
  }

  private fill(now: number) {
    const at = (daysAgo: number): Moment => ({ person: asPerson(PEOPLE.dana), at: now - daysAgo * DAY });
    const own = (id: PersonId, offered = false): Owner => ({ personId: id, subject: offered ? null : PEOPLE[id].subject, name: PEOPLE[id].name });
    const today = toDay(now);

    this.method = { ...this.method, decider: own(data.DECIDER) };
    data.AREA_OWNERS.forEach(({ id, owner, daysAgo }) => {
      this.areas.give(id, 0, PEOPLE[owner], at(daysAgo));

      if (daysAgo > 1) this.areas.visit(PEOPLE[owner], at(daysAgo).at);
    });
    this.areas.refuse('contracts', 'I only pay the invoices', { person: asPerson(PEOPLE.mira), at: at(1).at });
    data.SYSTEMS.forEach(({ id }) => this.answeredBy.set(id, PEOPLE.dana.subject));
    data.SYSTEMS.forEach(({ id, owner, operator, offered, impact, needs = [], ...system }) => this.systems.add(id, { ...system, needs, impact: impact && answered(impact, now), owner: own(owner, offered), operator: operator ? own(operator) : null, override: null, closed: false, revision: 1, ...this.recorded(at(82)) }, at(82)));
    Object.entries(data.DATA_OWNERS).forEach(([id, person]) => this.data.change(id, 0, { ...this.data.get(id), owner: own(person), revision: 1 }, at(80)));
    Object.entries(data.CONTROL_OWNERS).forEach(([id, person]) => this.controlOwners.set(id, { revision: 1, owner: own(person) }));
    data.ASSETS.forEach((asset) => this.addAsset(asset, now));
    data.VENDORS.forEach(({ id, owner, sourceKind, ...vendor }) => {
      const review = id === 'figma' ? null : { reviewedBy: asPerson(PEOPLE.dana), reviewedAt: new Date(now - 80 * DAY).toISOString(), conclusion: 'Fits our needs', nextBy: addMonths(today, 9) };

      if (sourceKind) this.vendorKinds.set(id, sourceKind);

      this.vendors.add(id, { ...vendor, ...this.documents(vendor), owner: own(owner), override: null, ...this.approved(id !== 'payroll', at(80)), review, exit: null, revision: 1, ...this.recorded(at(80)) }, at(80));
    });
    data.RISKS.forEach((risk) => this.addRisk(risk, own(risk.owner), at(70), today));
    data.TASKS.forEach((plan) => this.addTask(plan, own(plan.owner), now));
    data.DECISIONS.forEach(({ untilDays, ...decision }) =>
      this.decisions.set(decision.id, { ...decision, until: untilDays === null ? null : addDays(today, untilDays), revision: 1, closed: false, recordedBy: asPerson(PEOPLE.dana), recordedAt: new Date(at(30).at).toISOString(), confirmedBy: PEOPLE.anna.name })
    );
    data.COMPUTERS.forEach((computer) => this.saveComputerAs(computer, at(60), now));
    ['soc2', 'iso27001'].forEach((id) => this.scopes.set(id, { ...NO_SCOPE, inUse: true, revision: 1, periodFrom: addDays(today, -PERIOD_DAYS), periodTo: addMonths(today, 4) }));
    this.policies.fill(now);
  }

  private saveComputerAs({ id, holder, returnedDaysAgo, ...computer }: (typeof data.COMPUTERS)[number], moment: Moment, now: number) {
    const isBack = returnedDaysAgo !== undefined;

    this.saveComputer(id, { ...computer, holderId: isBack ? null : holder, issuedOn: holder && !isBack ? toDay(moment.at) : null, returnedOn: isBack ? toDay(now - returnedDaysAgo * DAY) : null, wipedOn: null }, moment);
  }

  private addRisk({ id, template, accepted, systems, dueInDays, ...risk }: data.RiskData, owner: Owner, moment: Moment, today: string) {
    if (template) this.riskTemplates.set(id, template);

    const acceptance = accepted ? { acceptedBy: asPerson(PEOPLE[accepted.by]), reason: accepted.reason, until: addDays(today, accepted.untilDays), exceptionReason: null } : null;

    this.risks.add(id, { ...risk, rated: true, owner, systems, description: risk.title, protections: protectionsOf(template), statements: [], acceptance, money: null, dueBy: dueInDays === undefined ? null : addDays(today, dueInDays), transfer: null, doneOn: null, avoidance: null, closed: false, method: 0, revision: 1, ...this.recorded(moment) }, moment);
  }

  private addTask({ topic, dueInDays, doneDaysAgo, result = '' }: data.TaskPlan, owner: Owner, now: number) {
    const { title, intervalMonths } = TASK_TEMPLATES.find((template) => template.topic === topic)!;
    const doneBy = asPerson(PEOPLE[(owner.personId ?? 'dana') as PersonId]);
    const completion = doneDaysAgo === undefined ? null : { doneBy, doneAt: new Date(now - doneDaysAgo * DAY).toISOString(), result, proofs: [{ location: 'Company drive, Security', fileHash: null }], checkOn: null, checked: null, restores: topic === 'restore-test' ? [{ systemId: 'shop', recoveryMinutes: 38, lossMinutes: 5 }] : [] };

    this.tasks.set(topic, { topic, title, owner, intervalMonths, dueBy: addDays(toDay(now), dueInDays), completion, completions: completion ? [completion] : [], closed: false, revision: 1, incidentId: null });
  }
}

function answered({ answeredDaysAgo, ...impact }: data.ImpactData, now: number): SystemImpact {
  const current = answeredDaysAgo < 365;

  return { ...impact, answeredBy: asPerson(PEOPLE.dana), answeredAt: new Date(now - answeredDaysAgo * DAY).toISOString(), current };
}

export function areaOfTopics(topics: readonly string[]): AreaId {
  return CONTROLS.find(({ id }) => topics.some((topic) => id === `policy.${topic}`))?.owner ?? 'security';
}

function isInOrder({ critical, high, medium, low }: StoredMethod['dueDays']): boolean {
  return critical <= high && high <= medium && medium <= low;
}
