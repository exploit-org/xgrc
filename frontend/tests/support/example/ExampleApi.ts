import type { Access, AccountAssignments, AiEntrance, AiEntranceChange, ApplicationRules, AreaChange, AreaId, AssignmentResult, AuditorAccessInput, BlankValues, CreatedInvitation, CurrentUser, ExceptionInput, Handover, IncidentStatementInput, Invitation, NewInvitation, OwnershipAnswer, PersonChange, PersonDifference, PersonJoining, PolicyApprovalInput, PolicyBlank, ProposalDecisions, ProposalItem, RecordedObservation, RemovedDrafts, SentLinks, Source, StartInput, SystemState, UploadedPolicyFile } from '../../../src/model/api.gen.ts';
import { addDays, addMonths, toDay } from '../../../src/util/calendar.ts';
import type { Book, Moment } from './Book.ts';
import { Confirmations } from './Confirmations.ts';
import { differencesBetween, pictureOf, unseenAnswers, type Difference, type Picture } from './differences.ts';
import { DECIDED, ROLE_STEPS } from './history.ts';
import type { StoredRequest } from './IncidentBook.ts';
import { usesOf } from './incidentViews.ts';
import { addReviews } from './reviews.ts';
import { addIncidents } from './incidents.ts';
import { grow } from './large.ts';
import { isAllowed } from './permissions.ts';
import { AreaViews } from './areaViews.ts';
import { APPLICATION, BLANKS, CHECKS, isOfApplication, POLICY_TEMPLATES, POLICY_TOPICS, RISK_TEMPLATES, TASK_TEMPLATES } from './catalog.ts';
import { Company, DAY, HOUR, type Content } from './Company.ts';
import { ASSETS, ORGANIZATION, SOURCES, type AssetData, type ExampleSource } from './data.ts';
import { entryHash, exampleKey, sha256, signEnvelope } from './ledger.ts';
import { AI_SUGGESTIONS } from './suggestions.ts';
import { asPerson, isReader, PEOPLE, type ExamplePerson, type PersonId, type Role } from './people.ts';
import { blankNamesIn, EXAMPLE_FILE } from './PolicyBook.ts';
import { RulesBook } from './RulesBook.ts';
import { PolicyViews } from './policyViews.ts';
import { Rejection, requireRule } from './rejection.ts';
import { partsOfScope, productOf } from './products.ts';
import { PLACES } from './staff.ts';
import { States } from './states.ts';
import { observationId, Views } from './views.ts';

export const SCENARIOS = ['company', 'start', 'quiet', 'empty', 'large', 'slow', 'failing', 'signed-out', 'clock'] as const;
export type Scenario = (typeof SCENARIOS)[number];
export type ExampleResponse = { readonly status: number; readonly body: unknown; readonly fileName?: string };

type Call = {
  readonly method: string;
  readonly path: readonly string[];
  readonly query: URLSearchParams;
  readonly body: unknown;
  readonly person: ExamplePerson;
  readonly moment: Moment;
};

const SOURCE_ID = /^[a-z0-9][a-z0-9-]{0,62}$/;
const FIRST_SEQUENCE = 1841;
/** A collector of the example answers by itself after this time, so one can see the whole way. */
const ANSWERS_AFTER = 6_000;
const LOOKS_AGAIN_AFTER = 4_000;
const SILENT_HOURS = 48;
const CONTENT: Partial<Record<Scenario, Content>> = { empty: 'nothing', start: 'sources' };
/** No week gets more tasks than this. */
const TASKS_IN_A_WEEK = 3;
const DOMAIN = 'tinybarge.example';

/** An imaginary startup that answers like the server. It keeps changes in memory until the restart. */
export class ExampleApi {
  private readonly scenario: Scenario;
  private readonly clock: () => number;
  private readonly company: Company;
  private readonly files = new Map<string, { readonly name: string; readonly content: Buffer }>();
  private sources: Source[];
  private invitations: readonly { readonly invitation: Invitation; readonly connectAt: number }[] = [];
  private repairs: readonly { readonly findingId: string; readonly at: number }[] = [];
  private sessionLost = false;
  private readonly confirmations: Confirmations;
  private readonly rules: RulesBook;
  /** Whether people work through an AI. */
  private entrance: Omit<AiEntrance, 'mayChange'>;
  /** While the example tells what happened before today. */
  private hoursBack = 0;

  /** @param now a fixed time or a clock for tests. Without it the real clock runs. */
  constructor(scenario: Scenario = 'company', now: number | (() => number) = Date.now) {
    this.scenario = scenario;
    this.clock = typeof now === 'number' ? () => now : now;
    this.company = new Company(this.now, CONTENT[scenario] ?? 'everything');
    this.sources = scenario === 'empty' ? [] : SOURCES.map((source) => this.toSource(source));
    this.files.set(sha256(EXAMPLE_FILE), { name: 'Incidents.pdf', content: Buffer.from(EXAMPLE_FILE) });

    this.rules = new RulesBook(scenario === 'company', PEOPLE.anna.name, [PEOPLE.mira.name, PEOPLE.anna.name], (days) => this.time(days * DAY));
    this.entrance = scenario === 'company' ? { open: true, clientIds: ['xgrc-ai'], revision: 1, changedBy: PEOPLE.kaan.name, changedAt: this.time(4 * DAY) } : { open: false, clientIds: [], revision: 0, changedBy: null, changedAt: null };
    if (scenario === 'company') this.company.suggestByAi(AI_SUGGESTIONS, PEOPLE.dana.name, this.time(DAY));
    this.confirmations = new Confirmations(this.company, (action) => this.attempt(action));

    if (scenario === 'large') grow(this.company, this.now);
    if (scenario === 'clock') this.company.incidents.clock = { problem: 'JUMPED', clock: this.time(-95 * 365 * DAY), compared: this.time(DAY) };
    if (scenario === 'company') addIncidents(this.company, this.now);
    if (scenario === 'company') addReviews(this.company, this.now);
    if (scenario === 'company') this.fillConfirmations();
  }

  private attempt(action: () => void): boolean {
    const restore = this.snapshot();

    try {
      action();

      return true;
    } catch (failure) {
      if (failure instanceof Rejection) return false;

      throw failure;
    } finally {
      restore();
    }
  }

  /** People of the example have asked for these before anybody opens it. */
  private fillConfirmations() {
    const ask = (personId: PersonId, hoursAgo: number, method: string, path: string, body?: unknown) => {
      this.hoursBack = hoursAgo;

      const { status, body: answer } = this.request(method, path, new URLSearchParams(), body, personId);

      if (status !== 202) throw new Error(`The example cannot ask for ${path}: ${JSON.stringify(answer)}`);
    };
    const open = this.states().findings().find(({ assetId }) => assetId === 'a-uploads')!;
    const { sequence: _sequence, recordedBy: _by, recordedAt: _at, ...site } = this.company.systems.get('office-backup');
    const { revision, title, owner, dueBy, closed } = this.company.task('access-review');

    [...DECIDED].reverse().forEach(({ daysAgo, ...decided }) => this.confirmations.remember({ ...decided, proposedAt: this.time((daysAgo + 1) * DAY), decidedAt: this.time(daysAgo * DAY) }));
    this.company.auditors.set('oskar', { until: addMonths(toDay(this.now), 1), by: PEOPLE.dana.name, at: this.time(5 * DAY) });
    ask('theo', 26, 'POST', `/v1/findings/${open.id}/exception`, { reason: 'Partners load pictures straight from there until the new page is ready', until: addMonths(toDay(this.now), 2) });
    ask('dana', 20, 'PUT', '/v1/tasks/access-review', { revision, title, owner: { personId: owner.personId, name: owner.name }, intervalMonths: 6, dueBy, closed, reason: 'Nobody new has joined for a year, and people who leave lose their access the same day' });
    ask('dana', 5, 'PUT', '/v1/systems/office-backup', { ...site, owner: { personId: 'mira', name: PEOPLE.mira.name }, audited: false, notAuditedReason: 'Nobody uses it since we moved to the cloud' });
    ask('kaan', 3, 'POST', '/v1/sources/aws-backups/admission');
    this.hoursBack = 0;
  }

  /** Every request answers like after an expired session, until somebody signs in again. */
  loseSession() {
    this.sessionLost = true;
  }

  renewSession() {
    this.sessionLost = false;
  }

  request(method: string, path: string, query: URLSearchParams, body?: unknown, personId: PersonId = 'dana'): ExampleResponse {
    if (this.scenario === 'signed-out' || this.sessionLost) return problem(401, 'UNAUTHENTICATED', 'Sign in first.');
    if (this.scenario === 'failing') return problem(500, 'INTERNAL_ERROR', '');

    this.connectInvited();
    this.lookAgain();
    this.company.approvals.publishDue(this.now);

    const person: ExamplePerson = { ...PEOPLE[personId], roles: this.company.people.get(personId)?.roles ?? [] };
    const call: Call = { method, path: path.split('/').slice(2).map(decodeURIComponent), query, body, person, moment: { person: asPerson(person), at: this.now } };

    try {
      this.requirePermission(path, call);

      return this.answer(call);
    } catch (failure) {
      if (failure instanceof Rejection) return problem(failure.status, failure.code, failure.message, failure.line);

      throw failure;
    }
  }

  private requirePermission(path: string, call: Call) {
    const { method, person } = call;

    if (path === '/v1/me') return;
    if (this.hasLeft(person)) throw new Rejection(403, 'ACCESS_ENDED', 'Your access has ended, because the company recorded that you left');
    if (person.roles.includes('AUDITOR') && this.auditorUntil(person.id) === null) throw new Rejection(403, 'ACCESS_NOT_OPEN', 'Nobody has opened the access yet');
    if (!isAllowed(method, path, person, () => this.isOwn(call))) throw new Rejection(403, 'ACCESS_DENIED', 'Your role does not allow this');
  }

  private answer(call: Call): ExampleResponse {
    const { method, path: [collection, id], person, body } = call;

    if (collection === 'me') return this.company.areas.visit(person, this.now), ok(this.me(person));
    if (collection === 'policy-approvals') return this.approvePolicies(call);
    if (collection === 'accounts' && id === 'assignments') return ok(this.assignAccounts(call));
    if (collection === 'handbook') return this.handbook(call);
    if (method === 'GET') return this.read(call);
    if (collection === 'areas' && id === 'opened') return this.company.areas.open(person.id), { status: 204, body: null };
    if (collection === 'proposals' && method === 'POST') return ok(this.confirmations.decide((body as ProposalDecisions).decisions, person, this.now));
    if (collection === 'proposals') return this.confirmations.takeBack(id!, person, this.now), { status: 204, body: null };

    return this.write(call);
  }

  /** Makes the change to see what it does. When it needs a second person, everything goes back and waits. */
  private write(call: Call): ExampleResponse {
    const { company } = this;
    const restore = this.snapshot();
    const before = this.picture();

    try {
      const response = this.change(call);
      const differences = differencesBetween(before, this.picture(), call.moment.person.subject, company.answeredBy);

      if (differences.every(({ item }) => item.reasons.length === 0)) return response;

      const important = differences.some(({ item }) => this.isImportant(item));
      const explained = explain(call, differences);

      restore();

      const proposal = this.confirmations.add({ author: call.person, at: call.moment.at, differences: explained, important, run: (moment) => void this.change({ ...call, moment }) });

      const [collection, incidentId, , dutyId = null] = call.path;
      const reason = explained.find(({ item }) => item.why !== null)?.item.why;

      if (collection === 'incidents' && incidentId && reason) company.incidents.ask(incidentId, reason, { proposalId: proposal, reasons: explained.flatMap(({ item }) => item.reasons) as StoredRequest['reasons'], dutyId }, call.moment);

      return { status: 202, body: { proposal } };
    } catch (failure) {
      restore();

      throw failure;
    }
  }

  private picture(): Picture {
    return pictureOf(this.company, this.sources, this.now);
  }

  private snapshot(): () => void {
    const undo = this.company.snapshot();
    const { sources, repairs } = this;

    return () => {
      undo();
      this.sources = sources;
      this.repairs = repairs;
    };
  }

  /** Something critical, or the whole company at once. */
  private isImportant({ kind, target }: ProposalItem): boolean {
    const states = this.states();
    const systemId = target?.kind === 'ASSET' ? this.company.asset(target.id).systemId : target?.kind === 'SYSTEM' ? target.id : null;

    if (['METHOD', 'SCOPE'].includes(kind)) return true;

    return systemId !== null && this.company.systems.has(systemId) && states.systemImportance(systemId).importance === 'CRITICAL';
  }

  private auditorUntil(id: string): string | null {
    const until = this.company.auditors.get(id)?.until ?? null;

    return until !== null && until >= toDay(this.now) ? until : null;
  }

  private hasLeft({ id }: ExamplePerson): boolean {
    return this.company.people.get(id)?.active === false;
  }

  private me(person: ExamplePerson): CurrentUser {
    const { id, subject, name, roles } = person;
    const leads = () => this.withRole('LEAD').map((lead) => lead.name);

    // Only whom to ask when this is wrong.
    if (this.hasLeft(person)) return { personId: id, subject, name, roles: [], isOwner: false, organization: ORGANIZATION, decider: false, auditorRoleIgnored: false, accessUntil: null, accessContacts: leads(), accessEnded: true, waitingForMe: 0, areas: [], startNeeded: false };

    const accessUntil = roles.includes('AUDITOR') ? this.auditorUntil(id) : null;
    const shut = roles.includes('AUDITOR') && accessUntil === null;

    return {
      personId: id,
      subject,
      name,
      roles,
      isOwner: this.views().isOwner(person),
      organization: ORGANIZATION,
      decider: this.company.decider?.personId === id,
      auditorRoleIgnored: false,
      accessUntil,
      accessContacts: shut ? leads() : [],
      accessEnded: false,
      waitingForMe: this.confirmations.countFor(person),
      areas: this.company.areas.of(id),
      startNeeded: roles.includes('LEAD') && this.isStartNeeded()
    };
  }

  private withRole(role: Role) {
    return [...this.company.people.values()].filter(({ active, roles }) => active && roles.includes(role));
  }

  private aiEntrance({ roles }: ExamplePerson): AiEntrance {
    return { ...this.entrance, mayChange: roles.includes('ADMINISTRATOR') };
  }

  private access(): Access {
    const { people, auditors } = this.company;
    const steps = this.scenario === 'empty' ? [] : ROLE_STEPS;
    const since = (id: string) => this.time((steps.find(({ person }) => person === id)?.daysAgo ?? 0) * DAY);

    return {
      people: [...people.values()].filter(({ active, roles }) => active && roles.length > 0).map(({ id, name, roles }) => ({ personId: id, name, roles, since: since(id) })),
      auditors: this.withRole('AUDITOR').map(({ id, name }) => {
        const given = auditors.get(id);

        return { personId: id, name, until: given?.until ?? null, open: this.auditorUntil(id) !== null, openedBy: given?.by ?? null, openedAt: given?.at ?? null };
      }),
      changes: steps.map(({ person, daysAgo, from, to }) => ({ at: this.time(daysAgo * DAY), name: PEOPLE[person].name, from, to })),
      ownConfirmations: this.confirmations.ownConfirmations()
    };
  }

  /** What somebody may open because they look after it, or because they decide about it. */
  private isOwn({ method, path: [collection, id, part], person }: Call): boolean {
    const views = this.views();
    const mine = views.myWork(person);
    const systems = mine.systems.map((system) => system.id);
    const decides = this.company.decider?.subject === person.subject;
    const areas = this.company.areas.of(person.id);


    if (collection === 'method') return true;
    if (collection === 'areas') return id === 'opened' || areas.includes(id as AreaId);
    if (id === 'usual' || collection === 'policy-blanks') return areas.includes('security');
    if (collection === 'accounts' || collection === 'computers' || collection === 'read-computers') return areas.includes('people');
    if (collection === 'access-reviews') return id !== undefined && this.isReviewer(id, person);
    if (collection === 'incidents') return id !== undefined && this.company.incidents.find(id).lead?.subject === person.subject;
    if (collection === 'ownerships') return [...mine.proposals, ...views.person(person.id).owns].some((item) => item.kind === id && item.id === part) || (id === 'TASK' && mine.tasks.some((task) => task.id === part));
    if (collection === 'risks') return id !== undefined && (decides || (method === 'GET' && this.company.risks.get(id).owner?.subject === person.subject));
    if (!views.isOwner(person)) return false;
    if (collection === 'people') return true;
    if (collection === 'assets') return !id || [null, ...systems].includes(this.company.asset(id).systemId);
    if (collection === 'controls') return mine.responsibilities.some((item) => item.kind === 'CONTROL' && item.id === id);
    if (collection === 'data') return mine.responsibilities.some((item) => item.kind === 'DATA' && item.id === id);
    if (collection === 'systems') return !id || (systems.includes(id) && (method === 'GET' || part === 'assets'));
    if (collection === 'vendors') return mine.vendors.some((vendor) => vendor.id === id);
    // Also when it is fixed and gone. About the assets of others nobody learns whether something fails there.
    if (collection === 'findings') return systems.includes(this.company.assets.get(id!.split('.')[0]!)?.systemId ?? '') || this.states().findings().some((finding) => finding.id === id && finding.owner?.subject === person.subject);
    if (collection === 'tasks') return mine.tasks.some((task) => task.id === id);

    return false;
  }

  private read({ path: [collection, id, other, version], query, person }: Call): ExampleResponse {
    const states = this.states();
    const views = this.views(states);
    const policies = new PolicyViews(states);

    switch (collection) {
      case 'access-reviews':
        return this.readReviews(id, other, query, person);
      case 'incidents':
      case 'incident-systems':
      case 'incident-rules':
      case 'incident-statements':
      case 'retention':
      case 'holds':
      case 'evidence-files':
      case 'private-texts':
        return this.readIncidents([collection, id, other], query, person);
      case 'home':
        return ok(views.home(person));
      case 'start':
        return ok(this.areas().start(person, this.isStartNeeded()));
      case 'areas':
        return ok(this.areas().list(person));
      case 'policy-blanks':
        return ok(this.blanks());
      case 'my-work':
        return ok(views.myWork(person));
      case 'findings':
        return ok(id ? views.finding(id, person, query.get('item')) : views.listFindings(query));
      case 'assets':
        return ok(id ? views.assetDetail(id) : views.listAssets(query, person));
      case 'systems':
        return ok(id ? views.systemDetail(id) : views.listSystems(person));
      case 'data':
        return ok(id ? views.dataDetail(id) : views.data());
      case 'computers':
        return ok(views.computers());
      case 'read-computers':
        return ok(views.readComputers());
      case 'vendors':
        return ok(id ? views.vendorDetail(id) : views.vendors());
      case 'vendor-suggestions':
        return ok(views.vendorSuggestions());
      case 'method':
        return ok(states.method());
      case 'risk-templates':
        return ok(views.riskTemplates());
      case 'risks':
        return ok(id ? views.riskDetail(id) : views.risks());
      case 'controls':
        return ok(id ? withoutDrafts(person, views.controlDetail(id, person)) : states.controls());
      case 'control-decisions':
        return ok(states.decisions());
      case 'requirements':
        return ok(other ? withoutDrafts(person, views.requirementDetail(id!, other)) : views.requirements(id!));
      case 'scopes':
        return ok(views.scope(id!));
      case 'frameworks':
        return ok(views.frameworks());
      case 'responsibilities':
        return ok(views.responsibilities());
      case 'applicability':
        return ok(views.applicability(id!));
      case 'people':
        return ok(id ? views.person(id) : isReader(person) ? views.people() : views.people().map((item) => ({ ...item, email: null, roles: [], looksAfter: 0, openFindings: 0, engineer: false, githubName: null, accounts: [], attention: [], sameAs: null })));
      case 'accounts':
        return ok(views.accounts());
      case 'policy-topics':
        return ok(POLICY_TOPICS);
      case 'policy-templates':
        return ok(POLICY_TEMPLATES);
      case 'policy-files':
        return this.file(id!);
      case 'policies':
        if (version) return ok(this.company.policies.find(id!).versions.find((item) => item.version === Number(version)));

        return ok(id ? policies.detail(id, person) : policies.list(!person.roles.includes('AUDITOR')));
      case 'task-templates':
        return ok(TASK_TEMPLATES);
      case 'tasks':
        return ok(id ? views.taskDetail(id, person) : views.tasks(person));
      case 'sources':
        return ok(this.sources.map((source) => ({ ...source, ...this.stateOf(source), ...(source.application && { rules: this.rules.stateOf(source.kind) }), blindControls: source.silent ? views.blind(source.id) : [], assetCount: [...this.company.assets.values()].filter(({ seen }) => source.id in seen).length })));
      case 'applications':
        return ok(id ? this.applicationOf(id, person.roles.includes('APPROVER')) : this.rules.list([...new Set(this.sources.filter(({ application }) => application).map(({ kind }) => kind))]));
      case 'invitations':
        return ok(this.invitations.map(({ invitation }) => invitation));
      case 'link-work':
        return ok(views.linkWork(query));
      case 'link-drafts':
        return ok(seesDrafts(person) ? views.linkDrafts(() => true) : []);
      case 'ai-entrance':
        return ok(this.aiEntrance(person));
      case 'proposals':
        return ok(this.confirmations.list(person, isReader(person)));
      case 'access':
        return ok(this.access());
      case 'observations':
        return this.observation(id!);
      case 'audit-package':
        return this.auditPackage(query.get('from'));
      default:
        throw new Rejection(404, 'NOT_FOUND', 'There is nothing at this address');
    }
  }

  private change(call: Call): ExampleResponse {
    const { method, path: [collection, id, part, other, control], person, moment } = call;
    const { company } = this;
    // The company checks the values. The shape of a request is tested against openapi.yaml.
    const body = call.body as never;
    const status = id ? 200 : 201;

    if (id === 'usual') return ok({ items: this.addUsual(collection!, moment) });

    switch (collection) {
      case 'start':
        return this.start(body, person, moment);
      case 'areas':
        return this.changeArea(call);
      case 'policy-blanks': {
        const values = Object.fromEntries((body as BlankValues).values.map(({ name, value }) => [name, value]));
        const submitted = company.policies.fillBlanks(values, moment);

        return ok({ blanks: this.blanks(), submitted });
      }
      case 'access-reviews':
        return this.changeReviews(call);
      case 'incidents':
      case 'incident-rules':
      case 'incident-statements':
      case 'retention':
      case 'holds':
      case 'evidence-files':
      case 'private-texts':
        return this.changeIncidents(call);
      case 'findings':
        return part === 'incident' ? this.reportFinding(id!, person, moment) : this.changeFinding(call);
      case 'ownerships':
        if (other === 'handover') company.offer(id!, part!, (body as Handover).to, moment);
        else company.answerOwnership(id!, part!, (body as OwnershipAnswer).accept, person, moment);

        return ok(this.views().myWork(person));
      case 'assets':
        company.recordAsset(id!, body, moment);

        return ok(this.views().assetDetail(id!));
      case 'systems': {
        const own = id ?? company.createSystem(body, moment);

        if (part === 'assets') company.addAssets(own, body, moment);
        else if (id) company.changeSystem(id, body, moment);

        this.rememberCalculated('systems', own);

        return { status, body: this.views().systemDetail(own) };
      }
      case 'computers': {
        const own = company.saveComputer(id ?? null, body, moment);

        return { status, body: this.views().computers().find((computer) => computer.id === own) };
      }
      case 'vendors': {
        const own = id ?? company.createVendor(body, moment);

        if (id) company.changeVendor(id, body, moment);

        this.rememberCalculated('vendors', own);

        return { status, body: this.views().vendorDetail(own) };
      }
      case 'vendor-suggestions':
        company.ignoredVendors.add(id!);

        return { status: 204, body: null };
      case 'method':
        company.changeMethod(body, moment);

        return ok(this.states().method());
      case 'risks': {
        const own = id ?? company.createRisk(body, moment);

        if (id) company.changeRisk(id, body, moment);

        return { status, body: this.views().riskDetail(own) };
      }
      case 'control-decisions': {
        const own = id ?? company.decide(body, moment);

        if (id) company.changeDecision(id, body, moment);

        return { status, body: this.states().decisions().find((decision) => decision.id === own) };
      }
      case 'requirements':
        requireRule(control !== undefined && (other === 'links' || other === 'drafts'), 'Only the links of a requirement can change');

        if (other === 'drafts') company.draftLink(id!, part!, control, body, moment);
        else company.changeLink(`${id}/${part}`, control, body, moment);

        return ok(this.views().requirementDetail(id!, part!));
      case 'link-drafts':
        if (id === 'submission') company.sendDrafts(body as SentLinks, moment);
        else company.removeDrafts(body as RemovedDrafts);

        return ok(this.views().linkDrafts(() => true));
      case 'ai-entrance':
        this.entrance = { ...(body as AiEntranceChange), revision: this.entrance.revision + 1, changedBy: person.name, changedAt: this.time(0) };

        return ok(this.aiEntrance(person));
      case 'scopes':
        company.changeScope(id!, body);

        return ok(this.views().scope(id!));
      case 'data': {
        const own = id ?? company.createData(body, moment);

        if (id) company.changeData(id, body, moment);

        return { status, body: this.views().dataDetail(own) };
      }
      case 'controls':
        if (part === 'suggestions') company.takeSuggestions(id!, body, moment);
        else company.changeControlOwner(id!, body, moment);

        return ok(this.views().controlDetail(id!, person));
      case 'applicability':
        return this.approveStatement(id!, body, moment);
      case 'people':
        return this.changePeople(call);
      case 'accounts':
        company.book.assign(id!, body, moment);

        return ok(this.views().accounts());
      case 'tasks': {
        const own = id ?? company.createTask(body, moment);

        if (part === 'completions') company.completeTask(own, body, moment);
        else if (part === 'check') company.checkTask(own, body, moment);
        else if (id) company.changeTask(id, body, moment);

        return { status, body: this.views().taskDetail(own, person) };
      }
      case 'policies':
        return this.changePolicy(call);
      case 'policy-files':
        return this.upload(call);
      case 'invitations':
        return method === 'DELETE' ? this.cancelInvitation(id!) : this.invite(body, person.name);
      case 'applications': {
        const refusal = this.rules.answer(id!, other!, body, person.name, this.time(0));

        return refusal ? problem(409, refusal, '') : ok(this.applicationOf(id!, true));
      }
      case 'sources':
        return this.changeSource(id!, part!);
      case 'access':
        company.auditors.set(part!, { until: (body as AuditorAccessInput).until, by: person.name, at: this.time(0) });

        return ok(this.access());
      default:
        throw new Rejection(404, 'NOT_FOUND', 'There is nothing at this address');
    }
  }

  private changeArea({ path: [, id, part], body, person, moment }: Call): ExampleResponse {
    const { areas, people } = this.company;
    const area = id as AreaId;

    if (part === 'refusal') {
      areas.refuse(area, (body as { readonly reason: string }).reason, moment);

      return ok(this.views().myWork(person));
    }

    const { revision, personId } = body as AreaChange;
    const next = people.get(personId);

    if (!next?.active) throw new Rejection(400, 'REFERENCE_NOT_FOUND', 'There is no such person');

    areas.give(area, revision, next, moment);
    if (area === 'technology') this.askAboutAnswers(person, moment);

    return ok(this.areas().area(area, person));
  }

  /** One question about all systems whose owner said how important they are. */
  private askAboutAnswers(author: ExamplePerson, { at }: Moment) {
    const { areas, answeredBy, people } = this.company;
    const differences = unseenAnswers(this.picture(), people.get(areas.ownerOf('technology')?.personId ?? '')?.subject ?? null, answeredBy);

    if (differences.length === 0) return;

    this.confirmations.add({ author, at, differences, important: differences.some(({ item }) => this.isImportant(item)), run: ({ confirmedBy }) => differences.forEach(({ item }) => answeredBy.set(item.target!.id, confirmedBy ?? '')) });
  }

  private start({ areas }: StartInput, person: ExamplePerson, moment: Moment): ExampleResponse {
    areas.forEach(({ areaId, revision, personId }) => this.company.areas.give(areaId, revision, this.company.people.get(personId)!, moment));

    if (!this.company.areas.wereAllGiven()) throw new Rejection(400, 'REGISTER_RULE_BROKEN', 'Every area needs an owner');

    this.askAboutAnswers(person, moment);

    const tasks = this.addUsual('tasks', moment).length;
    const policies = this.addUsual('policies', moment).length;

    return ok({ areas: this.areas().list(person), tasks, policies });
  }

  /** Everything usual that is missing. What exists stays. */
  private addUsual(collection: string, moment: Moment): readonly { readonly id: string; readonly name: string }[] {
    const { company } = this;
    const today = toDay(moment.at);

    if (collection === 'policies') return this.areas().missingPolicies().map((template) => company.policies.createUsual(template, company.knownBlanks(), moment));

    if (collection === 'tasks')
      return this.areas()
        .missingTasks()
        .toSorted((a, b) => a.intervalMonths - b.intervalMonths)
        .map(({ topic, title, intervalMonths }, index) => ({ id: company.createTask({ topic, title, owner: null, intervalMonths, dueBy: addDays(today, 19 + 7 * Math.floor(index / TASKS_IN_A_WEEK)) }, moment), name: title }));

    return RISK_TEMPLATES.filter(({ id, first }) => first && !company.riskTemplates.has(id) && !company.risks.has(id)).map(({ id, title, description, protections }) => {
      company.riskTemplates.set(id, id);
      company.risks.add(id, { title, description, owner: null, systems: [], rated: false, level: { likelihood: 1, impact: 1 }, residual: { likelihood: 0, impact: 1 }, treatment: 'MITIGATE', protections, statements: [], acceptance: null, money: null, dueBy: null, transfer: null, doneOn: null, avoidance: null, closed: false, method: company.method.revision, revision: 1, recordedBy: moment.person, recordedAt: new Date(moment.at).toISOString(), sequence: 1 }, moment);

      return { id, name: title };
    });
  }

  /** Every blank of the drafts once, in the order of the catalog. */
  private blanks(): readonly PolicyBlank[] {
    const drafts = this.company.policies.all().flatMap(({ id, draft }) => (draft?.state === 'EDITING' ? [{ id, text: draft.text }] : []));
    const names = [...new Set(drafts.flatMap(({ text }) => blankNamesIn(text)))];
    const position = (name: string) => BLANKS.findIndex((blank) => blank.name === name);

    return names
      .toSorted((a, b) => position(a) - position(b))
      .map((name) => {
        const { unit, usual = [], area } = BLANKS.find((blank) => blank.name === name) ?? {};
        const owner = area && this.company.areas.ownerOf(area)?.name;
        const rules = drafts.flatMap(({ id, text }) => (text.body.format === 'RULES' ? text.body.sections.flatMap(({ statements }) => statements) : []).filter((rule) => rule.text.includes(`[[${name}]]`)).map((rule) => ({ policyId: id, policyTitle: text.title, statementId: rule.id })));

        return { name, unit: unit === 'hours' ? 'HOURS' : unit === 'days' ? 'DAYS' : null, value: null, usual: [...(owner ? [owner] : []), ...usual.map((value) => value.replace('{domain}', DOMAIN))], rules };
      });
  }

  private approvePolicies({ method, path: [, id], body, person, moment }: Call): ExampleResponse {
    const { approvals } = this.company;

    if (method === 'GET') return ok(approvals.list(person, this.now));
    if (method === 'DELETE') return approvals.stop(id!, person), { status: 204, body: null };

    return ok(approvals.approve((body as PolicyApprovalInput).policies, person, moment));
  }

  /** Each account succeeds or fails alone. */
  private assignAccounts(call: Call): readonly AssignmentResult[] {
    return (call.body as AccountAssignments).accounts.map(({ id, ...assignment }) => {
      const { status, body } = this.request('PUT', `/v1/accounts/${encodeURIComponent(id)}`, call.query, assignment, call.person.id as PersonId);
      const { proposal = null, code = null, details = null } = body as Partial<AssignmentResult>;

      return { id, done: status === 200, proposal, code, details };
    });
  }

  private isReviewer(id: string, person: ExamplePerson): boolean {
    const { places, others } = this.company.reviews.find(id);

    return [...places, ...others].some(({ reviewer }) => reviewer.personId === person.id);
  }

  private readReviews(id: string | undefined, part: string | undefined, query: URLSearchParams, person: ExamplePerson): ExampleResponse {
    const views = this.views().reviews(person);

    if (!id) return ok(views.list());
    if (id === 'draft') return ok(views.draft());
    if (part === 'accounts') return ok(views.accounts(id, query));

    return ok(part === 'removals' ? views.removals(id) : views.detail(id));
  }

  private changeReviews({ path: [, id, part, number], body, person, moment }: Call): ExampleResponse {
    const { reviews } = this.company;
    const input = body as never;
    const own = id ?? reviews.start(input, moment);

    if (part === 'decisions') reviews.decide(own, input, moment);
    if (part === 'others') reviews.finishOther(own, Number(number), input, moment);
    if (part === 'closing') reviews.close(own, moment);

    return { status: id ? 200 : 201, body: this.views().reviews(person).detail(own) };
  }

  private readIncidents([collection, id, part]: readonly (string | undefined)[], query: URLSearchParams, person: ExamplePerson): ExampleResponse {
    const views = this.views().incidents(person);
    const { incidents, contents, systems } = this.company;

    switch (collection) {
      case 'incidents':
        if (!id) return ok(views.page(query, person));
        if (!views.isVisible(incidents.find(id), person)) throw new Rejection(404, 'INCIDENT_NOT_FOUND', 'There is no such incident');

        return ok(views.detail(id, person));
      case 'incident-systems':
        return ok(systems.all().filter(({ state }) => !state.closed).map(({ id: system, state }) => ({ id: system, name: state.name })).toSorted((a, b) => a.name.localeCompare(b.name)));
      case 'incident-rules':
        return ok(views.rules());
      case 'incident-statements':
        return ok(id ? views.preview(query.get('from')!, query.get('to')!) : incidents.statements);
      case 'retention':
        return ok(views.retention());
      case 'holds':
        return ok(views.holds());
      default: {
        if (part === 'uses') return ok(usesOf(this.states(), id!));

        const { name, content } = contents.open(id!);

        return { status: 200, body: content, fileName: name };
      }
    }
  }

  private changeIncidents({ path: [collection, id, part, dutyId], query, body, person, moment }: Call): ExampleResponse {
    const { incidents, contents } = this.company;
    const input = body as never;
    const views = () => this.views().incidents(person);
    const steps: Readonly<Record<string, () => void>> = {
      assessment: () => incidents.assess(id!, input, moment),
      notes: () => incidents.note(id!, input, moment),
      notifications: () => incidents.notify(id!, dutyId!, input, moment),
      corrections: () => incidents.correct(id!, input, moment),
      closing: () => {
        if (views().detail(id!, person).missingToClose.length > 0) throw new Rejection(409, 'INCIDENT_INCOMPLETE', 'Something is still missing');

        incidents.close(id!, input, moment);
      },
      reopening: () => incidents.reopen(id!, input, moment)
    };

    switch (collection) {
      case 'incidents':
        if (!id) return { status: 201, body: { id: incidents.report(input, person.id, moment) } };
        if (part) steps[part]!();
        else incidents.change(id, input, moment);

        return ok(views().detail(id, person));
      case 'incident-rules':
        incidents.changeRules(input);

        return ok(views().rules());
      case 'retention':
        if (id === 'clock') incidents.clock = null;
        else incidents.changeRetention(input);

        return ok(views().retention());
      case 'holds': {
        const own = id ?? incidents.hold(input, moment);

        if (id) incidents.endHold(id, moment);

        return { status: id ? 200 : 201, body: views().holds().find((item) => item.id === own) };
      }
      case 'incident-statements':
        return this.confirmIncidents(input, moment);
      default:
        if (!id) return { status: 201, body: contents.store(query.get('name') ?? '', body as Buffer) };

        contents.erased.set(id, { at: this.time(0), cause: 'REQUESTED', months: null });

        return ok(null);
    }
  }

  private confirmIncidents({ from, to, digest }: IncidentStatementInput, moment: Moment): ExampleResponse {
    const { gaps: _gaps, brokenControls: _broken, current: _current, ...preview } = this.views().incidents().preview(from, to);

    if (preview.digest !== digest) throw new Rejection(409, 'STATEMENT_CHANGED', 'The list has changed. Read it again');

    const statement = { ...preview, confirmedBy: moment.person, confirmedAt: this.time(0) };

    this.company.incidents.statements = [statement, ...this.company.incidents.statements];

    return { status: 201, body: statement };
  }

  private reportFinding(findingId: string, person: ExamplePerson, moment: Moment): ExampleResponse {
    const { action, assetName, systemId, since } = this.views().finding(findingId, person).finding;
    const id = this.company.incidents.report({ title: `${action}: ${assetName}`, description: null, noticedAt: since, systems: systemId ? [systemId] : [], proofs: [] }, person.id, moment);

    return { status: 201, body: { id } };
  }

  private changeFinding({ path: [, id = '', part], body, person, moment }: Call): ExampleResponse {
    const { finding } = this.views().finding(id, person);

    if (part === 'done') {
      if (!this.views().finding(id, person).mayAct) throw new Rejection(403, 'ACCESS_DENIED', 'Only the owner says that it is fixed');

      this.company.checking.add(id);
      this.repairs = [...this.repairs, { findingId: id, at: this.now + LOOKS_AGAIN_AFTER }];
    } else {
      const input = body as ExceptionInput;

      this.company.decide({ controlId: finding.controlId, target: 'ASSET', targetId: finding.assetId, kind: 'EXCEPTION', ...input }, moment);
    }

    return ok(this.views().finding(id, person));
  }

  private changePeople({ path: [, id, part], body, moment }: Call): ExampleResponse {
    if (!id) {
      const { name, email } = body as { readonly name: string; readonly email: string };
      const own = email.split('@')[0]!;

      this.company.people.set(own, { id: own, name, email, roles: [], subject: null, active: true, leftOn: null, erased: false, engineer: false, githubName: null });

      return { status: 201, body: this.views().person(own) };
    }

    const { book } = this.company;
    const { into = id, other = '' } = (body ?? {}) as Partial<PersonJoining & PersonDifference>;

    switch (part) {
      case 'handover':
        this.company.handOver(id, (body as Handover).to, moment);
        break;
      case 'joining':
        requireRule(this.views().person(id).owns.length === 0, 'This entry still looks after something');
        book.join(id, into, moment);
        break;
      case 'difference':
        book.tellApart(id, other);
        break;
      case 'erasure':
        book.erase(id);
        break;
      case 'staying':
        book.stay(id);
        break;
      default:
        book.change(id, body as PersonChange);
    }

    return ok(this.views().person(into));
  }

  private approveStatement(frameworkId: string, { digest }: { readonly digest: string }, moment: Moment): ExampleResponse {
    if (this.views().applicability(frameworkId).digest !== digest) throw new Rejection(409, 'STATEMENT_CHANGED', 'The statement has changed. Read it again');

    this.company.approval = { frameworkId, digest, by: moment };

    return ok(this.views().applicability(frameworkId));
  }

  private changePolicy({ method, path: [, id, ...action], body, person, moment }: Call): ExampleResponse {
    const { policies } = this.company;
    const input = (body ?? {}) as { readonly revision?: number; readonly comment?: string; readonly reason?: string; readonly version?: number; readonly reviewBy?: string };
    const { revision = 0, comment = '', reason = '', version = 0, reviewBy = '' } = input;
    const own = id ?? policies.create(body as never, moment);

    switch (id ? `${method} ${action.join('/')}` : 'new') {
      case 'new':
        break;
      case 'PUT draft':
        policies.save(own, body as never, moment);
        break;
      case 'DELETE draft':
        policies.discard(own);

        return { status: 204, body: null };
      case 'POST draft/submission':
        policies.submit(own, revision);
        break;
      case 'POST draft/return':
        policies.sendBack(own, revision, comment);
        break;
      case 'POST review':
        policies.review(own, version, reviewBy);
        break;
      case 'POST retirement':
        policies.retire(own, version, reason, moment);
        break;
      default:
        throw new Rejection(404, 'NOT_FOUND', 'There is nothing at this address');
    }

    return { status: id ? 200 : 201, body: new PolicyViews(this.states()).detail(own, person) };
  }

  private handbook({ method, path: [, id, part], person }: Call): ExampleResponse {
    const views = new PolicyViews(this.states());

    if (!id) return ok(views.handbook(person));
    if (part === 'file') {
      const { body } = views.handbookPolicy(id, person).text;

      return body.format === 'FILE' ? this.file(body.documentHash) : problem(404, 'NOT_FOUND', '');
    }

    if (method === 'POST') this.company.policies.confirm(id, person.subject);

    return ok(new PolicyViews(this.states()).handbookPolicy(id, person));
  }

  private upload({ body, query }: Call): ExampleResponse {
    const content = body as Buffer;
    const pdf = content.subarray(0, 5).toString('latin1') === '%PDF-';
    const word = content.subarray(0, 2).toString('latin1') === 'PK';

    requireRule(pdf || word, 'A policy file must be a PDF or a Word document');

    const name = query.get('name') ?? 'policy';
    const topics = (query.get('topics') ?? '').split(',').filter(Boolean);
    const suggested = topics.length > 0 ? topics : ['incident-response'];
    const questions = POLICY_TOPICS.filter(({ topic }) => suggested.includes(topic)).flatMap((topic) => topic.questions);
    const file = { name, mediaType: pdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', size: content.length, documentHash: sha256(content) };
    const found: UploadedPolicyFile = { file, suggestedTopics: suggested, answers: questions.slice(0, 2).map(({ id }, index) => ({ questionId: id, place: FOUND_SENTENCES[index]! })) };

    this.files.set(file.documentHash, { name, content });

    return { status: 201, body: found };
  }

  private file(hash: string): ExampleResponse {
    const file = this.files.get(hash);

    return file ? { status: 200, body: file.content, fileName: file.name } : problem(404, 'NOT_FOUND', '');
  }

  private invite({ sourceId, kind }: NewInvitation, createdBy: string): ExampleResponse {
    if (!SOURCE_ID.test(sourceId)) return problem(400, 'REQUEST_INVALID', 'The source ID is not valid.');
    if (this.sources.some((source) => source.id === sourceId)) return problem(409, 'SOURCE_ID_USED', `The ID ${sourceId} is already used. Choose another one.`);

    const invitation: Invitation = { id: sha256(`${sourceId}/${this.now}`).slice(0, 24), sourceId, kind, createdBy, expiresAt: new Date(this.now + HOUR).toISOString(), serverKeyId: exampleKey('server').keyId };
    const created: CreatedInvitation = { invitation, code: `xgrc-invite-${sha256(invitation.id).slice(0, 40)}` };

    this.invitations = [...this.invitations.filter((item) => item.invitation.sourceId !== sourceId), { invitation, connectAt: this.now + ANSWERS_AFTER }];

    return { status: 201, body: created };
  }

  private cancelInvitation(id: string): ExampleResponse {
    this.invitations = this.invitations.filter(({ invitation }) => invitation.id !== id);

    return { status: 204, body: null };
  }

  private connectInvited() {
    const ready = this.invitations.filter(({ connectAt }) => connectAt <= this.now);

    this.invitations = this.invitations.filter((item) => !ready.includes(item));

    for (const { invitation } of ready) {
      const example = SOURCES.find((source) => source.kind === invitation.kind) ?? { ...exampleOf(APPLICATION.kind), kind: invitation.kind };
      const source = { ...this.toSource({ ...example, silentHours: 0, registeredDays: 0, waits: true }), id: invitation.sourceId, registeredBy: invitation.createdBy };

      if (source.application) this.rules.bring(source.kind, source.id, this.time(0));

      // Without rules in use, the server takes no data of an application.
      this.sources = [...this.sources, source.application && !this.rules.isKnown(source.kind) ? { ...source, lastObservedAt: null, scopes: [], sees: [] } : source];
    }
  }

  /** Nothing of a source is in the company before its answers count. */
  private findAssets({ id: sourceId, kind }: Source) {
    const places = PLACES.filter((place) => (kind === 'directory' ? sourceId.startsWith(place.sourceId) : exampleOf(kind).id === place.sourceId));

    places.forEach(({ provider }) => this.company.book.readPlace(provider, sourceId));

    const example = exampleOf(kind);
    const found = ASSETS.filter(({ id, seen, state }) => example.id in seen && state !== 'GONE' && !this.company.assets.has(id));

    found.forEach((asset) => this.company.addAsset({ ...asset, systemId: null, state: 'NEW', seen: { [sourceId]: asset.seen[example.id]! } }, this.now));
  }

  /** The source reads again and sees that the finding is gone. */
  private lookAgain() {
    const ready = this.repairs.filter(({ at }) => at <= this.now);

    this.repairs = this.repairs.filter((item) => !ready.includes(item));

    for (const { findingId, at } of ready) {
      const [assetId = '', ...check] = findingId.split('.');
      const { controlId } = CHECKS.find(({ id }) => id === check.join('.'))!;
      const asset = this.company.asset(assetId);
      const finding = this.states().findings().find(({ id }) => id === findingId);
      const [sourceId = ''] = Object.keys(asset.seen);

      if (finding) this.company.repaired.set(findingId, { finding, repair: { seenAt: new Date(at).toISOString(), sourceId, kind: finding.location.kind, kindName: finding.location.kindName, gone: false } });

      this.company.checking.delete(findingId);
      this.company.assets.set(assetId, { ...asset, controls: { ...asset.controls, [controlId]: { status: 'PROVEN' } } });
    }
  }

  private changeSource(id: string, step: string): ExampleResponse {
    const source = this.sources.find((item) => item.id === id);

    if (!source) return problem(404, 'SOURCE_NOT_FOUND', `There is no source ${id}.`);
    if (step === 'revocation') return this.revoke(source);
    if (step === 'admission') {
      this.replace(source, { state: 'COUNTS' });
      this.findAssets(source);
    } else {
      requireRule(source.state === 'REVOKED', 'Only a source that is turned off can be taken out');
      this.replace(source, { state: 'REMOVED' });
    }

    return ok(null);
  }

  private revoke(source: Source): ExampleResponse {
    if (source.revokedAt) return problem(409, 'SOURCE_ALREADY_REVOKED', `${source.id} is already revoked.`);

    return ok(this.replace(source, { revokedAt: this.time(0), state: source.state === 'COUNTS' ? 'REVOKED' : 'REMOVED' }));
  }

  private replace(source: Source, change: Partial<Source>): Source {
    const next = { ...source, ...change };

    this.sources = this.sources.map((item) => (item === source ? next : item));

    return next;
  }

  private stateOf({ id, state }: Source): Pick<Source, 'state' | 'waiting'> {
    const waiting = this.company.waiting.get(`SOURCE/${id}`) ?? null;

    return { waiting, state: waiting && state === 'WAITING' ? 'PROPOSED' : state };
  }

  private auditPackage(from: string | null): ExampleResponse {
    if (from && Date.parse(from) > this.now) return problem(400, 'REQUEST_INVALID', 'The first day is in the future.');

    const emptyZip = Buffer.alloc(22);

    emptyZip.write('PK\x05\x06', 'latin1');

    return ok(emptyZip);
  }

  /** The signed answer behind one check of one asset. */
  private observation(id: string): ExampleResponse {
    for (const asset of this.company.assets.values())
      for (const [controlId, answer] of Object.entries(asset.controls)) {
        const check = CHECKS.find((item) => item.controlId === controlId && (answer.check === undefined || item.id === answer.check))!;

        if (observationId(asset.id, check.id) === id) return ok(this.recordAnswer(id, asset, check, answer.failed ?? [], answer.status));
      }

    return problem(404, 'OBSERVATION_NOT_FOUND', '');
  }

  private recordAnswer(id: string, asset: AssetData, check: (typeof CHECKS)[number], failedItems: readonly string[], status: RecordedObservation['results'][number]['status']): RecordedObservation {
    const [sourceId = ''] = Object.keys(asset.seen);
    const key = exampleKey(sourceId);
    const finished = this.now - 2 * HOUR;
    const observation = {
      id,
      source: { id: sourceId, kind: this.sources.find((source) => source.id === sourceId)?.kind ?? 'aws', collectorVersion: '0.1.0' },
      fact: check.fact,
      scope: asset.place,
      query: { operations: [check.fact], parameters: {} },
      startedAt: new Date(finished - 4_000).toISOString(),
      finishedAt: new Date(finished).toISOString(),
      completeness: { complete: true, pages: 1 },
      items: [{ id: asset.name, attributes: { working: status === 'PROVEN' } }]
    };
    const envelope = signEnvelope(observation, key);
    const previousHash = sha256('entries before the example');

    return {
      sequence: FIRST_SEQUENCE,
      recordedAt: new Date(finished + 1_200).toISOString(),
      hash: entryHash(FIRST_SEQUENCE, finished + 1_200, previousHash, envelope),
      previousHash,
      keyId: key.keyId,
      envelope,
      observation,
      sourceName: productOf(observation.source.kind),
      factTitle: 'What the check needs to know',
      application: observation.source.kind === APPLICATION.kind,
      results: [{ checkId: check.id, controlId: check.controlId, title: check.title, assetId: asset.id, status, reason: null, failedCount: failedItems.length, failedItems }],
      recheck: [{ name: 'Command', kind: 'CODE', language: 'SHELL', text: '# Every database in this region\naws rds describe-db-instances --region <region>' }]
    };
  }

  private applicationOf(kind: string, mayDecide: boolean): ApplicationRules {
    const rules = this.rules.find(kind, mayDecide);
    const isHere = kind === APPLICATION.kind && rules.inUse !== null;

    return { ...rules, controls: isHere ? this.views().controlStates(isOfApplication) : [] };
  }

  /** A new decision about the importance remembers what the answers gave at that moment. */
  private rememberCalculated(name: 'systems' | 'vendors', id: string) {
    const book = this.company[name] as Book<SystemState>;
    const state = book.get(id);

    if (!state.override || state.override.calculated !== 'NOT_RATED') return;

    const states = this.states();
    const { suggested } = name === 'systems' ? states.systemImportance(id) : states.vendorImportance(id);

    book.adjust(id, { ...state, override: { ...state.override, calculated: suggested } });
  }

  private toSource({ id, kind, registeredDays, silentHours, sees, scopes, waits = false }: ExampleSource): Source {
    return {
      id,
      kind,
      kindName: productOf(kind),
      application: !SOURCES.some((source) => source.kind === kind) || kind === APPLICATION.kind,
      rules: null,
      rulesProblem: null,
      keyId: exampleKey(id).keyId,
      registeredBy: PEOPLE.mira.name,
      registeredAt: this.time(registeredDays * DAY),
      lastObservedAt: this.time(silentHours * HOUR),
      silent: silentHours > SILENT_HOURS,
      revokedAt: null,
      sees,
      assetCount: 0,
      blindControls: [],
      gaps: waits ? [] : scopes.flatMap(({ name, problem: reason }) => (reason ? [{ title: sees.at(-1)!, scope: name, problem: reason, expected: reason.startsWith('FIELD_WRONG') ? 'on, off, or unknown' : null }] : [])),
      state: waits ? 'WAITING' : 'COUNTS',
      scopes: scopes.map((scope) => ({ ...scope, ...partsOfScope(kind, scope.name) })),
      waiting: null
    };
  }

  private views(states: States = this.states()): Views {
    return new Views(states, this.sources, (viewer) => this.confirmations.list(viewer, isReader(viewer)).waiting);
  }

  private areas(): AreaViews {
    return new AreaViews(this.states());
  }

  /** The start waits for the first source whose answers count. */
  private isStartNeeded(): boolean {
    return this.sources.some(({ state }) => state === 'COUNTS') && !this.company.areas.wereAllGiven();
  }

  private states(): States {
    return new States(this.company, this.now);
  }

  private get now(): number {
    return this.clock() - this.hoursBack * HOUR;
  }

  private time(age: number): string {
    return new Date(this.now - age).toISOString();
  }
}

/** In these requests the field is only for the second person. Elsewhere a field with this name belongs to the record. */
const WITH_REASON = /^(?:accounts\/[^/]+|people\/[^/]+(?:\/(?:joining|erasure|staying))?|sources\/[^/]+\/removal|requirements\/.+\/links\/[^/]+|(?:tasks|vendors|scopes|risks|data)\/[^/]+|systems(?:\/[^/]+(?:\/assets)?)?|method|incidents\/[^/]+(?:\/(?:assessment|closing|notifications\/[^/]+))?|incident-rules|retention|holds\/[^/]+\/end|(?:evidence-files|private-texts)\/[^/]+\/erasure)$/;
/** These explain themselves. */
const EXPLAINED: readonly ProposalItem['kind'][] = ['SOURCE_ADMISSION', 'POLICY_REVIEW', 'AREA'];

/** Puts the reason of the author to what waits. A new reason in the record itself is enough too. */
function explain({ path, body }: Call, differences: readonly Difference[]): readonly Difference[] {
  const given = (body ?? {}) as { readonly reason?: string | null; readonly changeReason?: string | null };
  const field = path[0] === 'risks' ? given.changeReason : given.reason;
  const reason = WITH_REASON.test(path.join('/')) ? field?.trim() || null : null;
  const isOpen = ({ item }: Difference) => item.why === null && !EXPLAINED.includes(item.kind) && item.reasons.some((name) => name !== 'OWN_ANSWERS');

  if (reason === null && differences.some(isOpen)) throw new Rejection(400, 'REASON_REQUIRED', 'Say why, because a second person has to confirm it');

  return differences.map((difference) => ({ ...difference, item: { ...difference.item, why: difference.item.why ?? reason } }));
}

function exampleOf(kind: string): ExampleSource {
  return SOURCES.find((source) => source.kind === kind)!;
}

const FOUND_SENTENCES = ['Everybody reports a suspicion in the channel #security.', 'The engineer on duty decides what happens next.'];

function ok(body: unknown): ExampleResponse {
  return { status: 200, body };
}

function problem(status: number, code: string, details: string, line?: number): ExampleResponse {
  return { status, body: { code, details, ...(line !== undefined && { line }) } };
}

/** Drafts are working papers of those who write and approve them. */
function seesDrafts({ roles }: ExamplePerson): boolean {
  return roles.includes('LEAD') || roles.includes('APPROVER');
}

function withoutDrafts<T extends { readonly drafts: readonly unknown[] }>(person: ExamplePerson, page: T): T {
  return seesDrafts(person) ? page : { ...page, drafts: [] };
}
