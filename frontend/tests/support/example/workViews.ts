import { productOf } from './products.ts';
import type { AreaId, Finding, Owner, Severity, Target, Work, WorkAction, WorkCall, WorkItem, WorkWait } from '../../../src/model/api.gen.ts';
import { addDays, toDay } from '../../../src/util/calendar.ts';
import { shortName } from '../../../src/util/name.ts';
import { formatDay } from '../../../src/util/time.ts';
import { AREAS, RISK_TEMPLATES, TASK_TEMPLATES } from './catalog.ts';
import { AreaViews } from './areaViews.ts';
import type { ExamplePerson } from './people.ts';
import { blankNamesIn } from './PolicyBook.ts';
import { PolicyViews } from './policyViews.ts';
import { isPresent } from './states.ts';
import { NEEDS, type Views } from './views.ts';

const MOST_UPCOMING = 3;
const MOST_OTHERS = 100;
const DAYS: Readonly<Record<Severity, number>> = { CRITICAL: 0, HIGH: 5, MEDIUM: 10, LOW: 24 };
const KINDS = { DATABASE: 'Database', FILE_STORE: 'File storage', SERVICE: 'Service', SERVER: 'Server', ENTRY_POINT: 'Address', CODE: 'Repository', ACCOUNT: 'Account' } as const;

/** An item with the area that decides who else sees it. */
type Placed = WorkItem & { readonly area: AreaId };
type Rest = Partial<Pick<WorkItem, 'detail' | 'count' | 'broken' | 'dueAt' | 'waiting' | 'why' | 'place'>> & { readonly severity?: Severity; readonly dueBy?: string | null };

const count = (number: number, one: string, many = `${one}s`) => `${number} ${number === 1 ? one : many}`;
const open = (label: string, kind: Target['kind'], id = ''): WorkAction => ({ kind: 'OPEN', label, target: { kind, id }, call: null });
const act = (label: string, target: Target, call: WorkCall): WorkAction => ({ kind: 'DO', label, target, call });

/** The one list of a person. The server decides the same with its own, stricter rules. */
export class WorkViews {
  private readonly views: Views;
  private readonly person: ExamplePerson;
  private readonly today: string;

  constructor(views: Views, person: ExamplePerson) {
    this.views = views;
    this.person = person;
    this.today = toDay(views.states.now);
  }

  private get states() {
    return this.views.states;
  }

  private get company() {
    return this.states.company;
  }

  work(): Work {
    const { areas } = this.company;
    const own = areas.of(this.person.id);
    const all = [...this.incidents(), ...this.owners(), ...this.findings(), ...this.assets(), ...this.people(), ...this.policies(), ...this.risks(), ...this.vendors(), ...this.tasks(), ...this.sources()].toSorted(inOrder);
    // While nobody answers for something, the lead does.
    const isMine = ({ owner }: Placed) => (owner ? owner.personId === this.person.id : this.person.roles.includes('LEAD'));
    const mine = [...all.filter(isMine), ...this.forMe()].toSorted(inOrder);
    const seesAll = this.person.roles.includes('LEAD') || own.includes('decisions');
    const others = all.filter((item) => !isMine(item) && item.waiting?.reason !== 'MORE_TIME' && (seesAll || own.includes(item.area)));

    return {
      todo: mine.filter(({ waiting }) => waiting === null).map(withoutArea),
      waiting: [...mine.filter(({ waiting }) => waiting !== null), ...this.requested()].map(withoutArea),
      upcoming: this.planned().slice(0, MOST_UPCOMING).map(withoutArea),
      others: others.slice(0, MOST_OTHERS).map(withoutArea),
      otherCount: others.length,
      newAreas: AREAS.filter(({ id }) => own.includes(id) && areas.isNew(id, this.states.now)).map(({ id, name }) => ({ id, name })),
      areas: new AreaViews(this.states).visible(this.person)
    };
  }

  private item(area: AreaId, id: string, kind: WorkItem['kind'], title: string, owner: Owner | null, action: WorkAction, { severity, dueBy = severity ? addDays(this.today, DAYS[severity]) : null, ...rest }: Rest = {}): Placed {
    return { id, kind, title, detail: '', why: null, place: null, count: 1, severity: severity ?? null, broken: false, dueBy, dueAt: null, owner, waiting: null, action, ...rest, area };
  }

  private ownerIn(area: AreaId, own: Owner | null = null) {
    return this.states.ownerIn(area, own);
  }

  private incidents(): readonly Placed[] {
    const { clocks, reports, incidents } = this.views.incidents().running(this.person, false);
    const leadOf = (id: string) => this.ownerIn('security', this.company.incidents.find(id).lead);

    const { clock } = this.company.incidents;

    return [
      ...(clock ? [this.item('security', 'server-clock', 'SERVER', 'Check the clock of the server', this.ownerIn('security'), open('Open', 'RETENTION'), { detail: `It says ${formatDay(clock.clock)}. Old files are not deleted until somebody checks this`, severity: 'HIGH', broken: true })] : []),
      ...clocks.map(({ incidentId, dutyId, title, whom, deadline }) => this.item('security', `clock-${incidentId}-${dutyId}`, 'CLOCK', `Tell ${whom}`, leadOf(incidentId), open('Open', 'INCIDENT', incidentId), { detail: title.text ?? '', severity: 'CRITICAL', broken: true, dueBy: deadline?.slice(0, 10) ?? null, dueAt: deadline })),
      ...reports.map(({ id, title }) => this.item('security', `report-${id}`, 'REPORT', `Assess the report: ${title.text ?? id}`, leadOf(id), open('Assess', 'INCIDENT', id), { severity: 'CRITICAL', broken: true })),
      ...incidents.filter(({ id }) => !clocks.some(({ incidentId }) => incidentId === id)).map(({ id, title, personalData }) => this.item('security', `incident-${id}`, 'INCIDENT', `Handle the incident: ${title.text ?? id}`, leadOf(id), open('Open', 'INCIDENT', id), { detail: personalData === 'UNKNOWN' ? 'Is personal data affected?' : '', severity: 'HIGH' }))
    ];
  }

  private findings(): readonly Placed[] {
    return this.states.findings().map((finding) => {
      const { id, action, why, assetId, subject, systemName, areaId, owner, severity, dueBy } = finding;
      const [type] = this.company.asset(assetId).types;
      const waiting = this.waitOf(finding);

      return this.item(areaId, `finding-${id}`, 'FINDING', `${action}: ${shortName(subject)}`, owner, open(waiting ? 'Open' : 'Fix', 'FINDING', id), { detail: [type && KINDS[type], systemName].filter(Boolean).join(', '), why, severity, dueBy, broken: true, waiting });
    });
  }

  private waitOf({ state, dueBy, assetId, controlId }: Finding): WorkWait | null {
    const wait = (reason: WorkWait['reason'], rest: Partial<WorkWait> = {}): WorkWait => ({ reason, names: [], until: null, missingRole: null, ...rest });

    if (state === 'CHECKING') return wait('NEXT_READING');
    if (state === 'EXCEPTION') return wait('MORE_TIME', { until: dueBy });

    if (state !== 'PROPOSED') return null;

    const asked = this.states.waitingFor('FINDING', `${assetId}/${controlId}`);

    return wait('SECOND_PERSON', { names: asked?.confirmers ?? [], missingRole: asked?.missingRole ?? null });
  }

  private assets(): readonly Placed[] {
    const owner = this.ownerIn('technology');
    const unsorted = [...this.company.assets.values()].filter((asset) => asset.systemId === null && isPresent(asset));
    const single = unsorted.flatMap((asset) => {
      const suggestion = this.views.suggest(asset);

      return suggestion?.systemId ? [{ asset, system: { id: suggestion.systemId, name: suggestion.systemName }, suggestion }] : [];
    });
    const rest = unsorted.length - single.length;

    return [
      ...single.map(({ asset: { id, name }, system, suggestion }) =>
        this.item('technology', `asset-${id}`, 'ASSETS', `Assign ${shortName(name)} to a system`, owner, act(`Assign to ${system.name}`, { kind: 'ASSET', id }, { operation: 'addAssets', systemId: system.id, body: { revision: this.company.systems.get(system.id).revision, assetIds: [id], keepAdding: false } }), { detail: suggestion.reason, severity: 'MEDIUM', broken: true })
      ),
      ...(rest > 0 ? [this.item('technology', 'assets', 'ASSETS', `Assign ${count(rest, 'asset')} to ${rest === 1 ? 'a system' : 'systems'}`, owner, open('Assign', 'ASSET'), { count: rest, severity: 'MEDIUM', broken: true })] : [])
    ];
  }

  private people(): readonly Placed[] {
    const { strays } = this.views.accounts();
    const suggested = strays.filter(({ suggestion }) => suggestion !== null).length;
    const leavers = this.views.people().filter(({ attention }) => attention.includes('LEFT_BUT_OPEN'));
    const owner = this.ownerIn('people');

    return [
      ...leavers.map(({ id, name, accounts }) => this.item('technology', `leaver-${id}`, 'LEAVER', `Close the accounts of ${name}`, this.ownerIn('technology'), open('Open', 'PERSON', id), { detail: [...new Set(accounts.filter(({ state }) => state === 'ACTIVE').map(({ provider }) => productOf(provider)))].join(' and '), severity: 'CRITICAL', broken: true })),
      ...(strays.length > 0 ? [this.item('people', 'accounts', 'ACCOUNTS', `Assign ${count(strays.length, 'account')} to people`, owner, open('Assign', 'ACCOUNTS'), { detail: suggested > 0 ? count(suggested, 'suggestion') : '', count: strays.length, severity: 'HIGH', broken: true })] : []),
      ...[...this.company.computers.values()].flatMap((computer) => {
        const { id, revision, model, serialNumber, holder, holderWorksHere, issuedOn, returnedOn, wipedOn } = computer;
        const change = (label: string, days: Partial<typeof computer>): WorkAction => act(label, { kind: 'COMPUTER', id }, { operation: 'changeComputer', computerId: id, body: { revision, model, serialNumber, holderId: null, issuedOn: days.returnedOn ? null : issuedOn, returnedOn, wipedOn, ...days } });
        const detail = `${model}, ${serialNumber}`;

        if (holder && !holderWorksHere) return [this.item('people', `computer-${id}`, 'COMPUTER', `Get the laptop of ${holder.name} back`, owner, change('Returned', { returnedOn: this.today }), { detail, severity: 'HIGH', broken: true })];

        return returnedOn && !wipedOn ? [this.item('people', `computer-${id}`, 'COMPUTER', `Wipe the returned laptop ${serialNumber}`, owner, change('Wiped', { wipedOn: this.today }), { detail, severity: 'CRITICAL', broken: true })] : [];
      })
    ];
  }

  private policies(): readonly Placed[] {
    const views = new PolicyViews(this.states);
    const all = views.list().filter(({ state }) => state !== 'RETIRED');
    const security = this.ownerIn('security');
    const blanks = new Set(this.company.policies.all().flatMap(({ draft }) => (draft ? blankNamesIn(draft.text) : []))).size;
    const ready = all.filter(({ draftState }) => draftState === 'WAITING_FOR_APPROVAL');
    const missing = new AreaViews(this.states).missingPolicies().length;
    const [first] = ready;
    const approve = (title: string, detail: string, action: WorkAction) => this.item('decisions', 'policy-approval', 'POLICY_APPROVAL', title, this.ownerIn('decisions'), action, { detail, count: ready.length, severity: 'MEDIUM' });

    return [
      ...(blanks > 0 ? [this.item('security', 'blanks', 'POLICY_BLANKS', `Fill in ${count(blanks, 'blank')} in the policies`, security, open('Fill in', 'POLICY_BLANKS'), { detail: 'Names, addresses and times', count: blanks, severity: 'MEDIUM' })] : []),
      ...(ready.length === 1 ? [approve(`Approve the ${lower(first!.title)}`, first!.summary ?? '', open('Read', 'POLICY', first!.id))] : ready.length > 1 ? [approve(`Approve ${ready.length} policies`, '', open('Read', 'POLICY_APPROVALS'))] : []),
      ...(missing > 0 && this.company.areas.wereAllGiven() ? [this.item('security', 'policies', 'POLICY', `Write ${count(missing, 'missing policy', 'missing policies')}`, security, act(`Draft ${missing === 1 ? 'it' : `all ${missing}`}`, { kind: 'POLICY', id: '' }, { operation: 'writeUsualPolicies' }), { detail: 'From templates', count: missing, severity: 'LOW' })] : []),
      ...all.filter(({ state }) => state === 'REVIEW_OVERDUE').map(({ id, title, owner }) => this.item('security', `policy-${id}`, 'POLICY', `Review the ${lower(title)}`, owner, open('Review', 'POLICY', id), { detail: 'Its yearly review is over', severity: 'MEDIUM', broken: true })),
      ...all.filter(({ openQuestions }) => openQuestions > 0).map(({ id, title, owner, openQuestions }) => this.item('security', `questions-${id}`, 'POLICY', `Complete the policy ${title}`, owner, open('Open', 'POLICY', id), { detail: count(openQuestions, 'open question'), severity: 'MEDIUM' }))
    ];
  }

  private risks(): readonly Placed[] {
    const risks = this.views.risks();
    const security = this.ownerIn('security');
    const unrated = risks.filter(({ state }) => state === 'NOT_RATED').length;
    const usual = RISK_TEMPLATES.filter(({ first }) => first).length;

    return [
      ...risks.filter(({ state }) => state === 'TO_DECIDE').map(({ id, title, position }) => this.item('decisions', `risk-${id}`, 'RISK', `Decide about a risk: ${title}`, this.company.decider, open('Decide', 'RISK', id), { detail: `${position.now} risk`, severity: 'HIGH' })),
      ...risks.filter(({ overdue }) => overdue).map(({ id, title, owner }) => this.item('security', `plan-${id}`, 'RISK', `Finish the plan: ${title}`, owner, open('Open', 'RISK', id), { severity: 'HIGH', broken: true, dueBy: this.company.risks.get(id).dueBy })),
      ...(unrated > 0 ? [this.item('security', 'risks', 'RISKS', `Rate ${count(unrated, 'risk')}`, security, open('Rate', 'RISK'), { count: unrated, severity: 'MEDIUM' })] : []),
      ...(risks.length === 0 && this.company.areas.wereAllGiven() ? [this.item('security', 'usual-risks', 'RISKS', `Add ${usual} common risks`, security, act(`Add all ${usual}`, { kind: 'RISK', id: '' }, { operation: 'addUsualRisks' }), { count: usual, severity: 'LOW' })] : [])
    ];
  }

  private vendors(): readonly Placed[] {
    return this.views.vendors().flatMap(({ id, name, owner, purpose, needs }) => {
      const missing = needs.filter(({ status }) => status === 'BROKEN').map(({ kind }) => NEEDS[kind]);
      const title = missing.length === 1 ? `Add the ${missing[0]} of ${name}` : `Complete ${name}`;

      return missing.length > 0 ? [this.item('contracts', `vendor-${id}`, 'VENDOR', title, owner, open('Open', 'VENDOR', id), { detail: missing.length === 1 ? (purpose ?? '') : `Missing: ${missing.join(', ')}`, severity: 'MEDIUM', broken: true })] : [];
    });
  }

  private tasks(): readonly Placed[] {
    const due = this.views.tasks(null).filter(({ state }) => ['OVERDUE', 'DUE_SOON', 'TO_CHECK'].includes(state));
    const missing = TASK_TEMPLATES.filter(({ topic }) => !this.company.tasks.has(topic)).length;
    const repeats = (months: number | null) => (months === null ? '' : ({ 3: 'Quarterly', 12: 'Yearly' } as Readonly<Record<number, string>>)[months] ?? `Every ${months} months`);

    return [
      ...due.map(({ id, title, areaId, owner, dueBy, state, intervalMonths }) => this.item(areaId, `task-${id}`, 'TASK', state === 'TO_CHECK' ? `Check whether it worked: ${title}` : intervalMonths === null ? title : `Do the ${lower(title)}`, owner, open('Open', 'TASK', id), { detail: repeats(intervalMonths), severity: state === 'OVERDUE' ? 'HIGH' : 'MEDIUM', broken: state === 'OVERDUE', dueBy })),
      ...(missing > 0 && this.company.areas.wereAllGiven() ? [this.item('security', 'tasks', 'TASKS', `Schedule ${count(missing, 'recurring task')}`, this.ownerIn('security'), act(missing === 1 ? 'Schedule' : `Schedule all ${missing}`, { kind: 'TASK', id: '' }, { operation: 'scheduleUsualTasks' }), { count: missing, severity: 'LOW' })] : [])
    ];
  }

  private planned(): readonly Placed[] {
    return this.views
      .tasks(null)
      .filter(({ state, owner }) => (state === 'PLANNED' || state === 'DONE') && owner?.personId === this.person.id)
      .toSorted((a, b) => a.dueBy.localeCompare(b.dueBy))
      .map(({ id, title, areaId, owner, dueBy }) => this.item(areaId, `task-${id}`, 'TASK', title, owner, open('Open', 'TASK', id), { dueBy }));
  }

  private sources(): readonly Placed[] {
    const administrator = [...this.company.people.values()].find(({ active, roles }) => active && roles.includes('ADMINISTRATOR'));
    const owner = administrator ? { personId: administrator.id, subject: administrator.subject, name: administrator.name } : this.ownerIn('technology');

    return [
      ...this.views.sources.filter(({ silent, state }) => silent && state === 'COUNTS').map(({ id }) => this.item('technology', `source-${id}`, 'SOURCE', `Reconnect ${id}`, owner, open('Open', 'SOURCE', id), { detail: `No answer for 3 days. ${count(this.views.blind(id).length, 'control')} not checked`, severity: 'HIGH', broken: true })),
      ...this.views.sources.filter(({ gaps }) => gaps.length > 0).map(({ id, kind, kindName, application, gaps: [gap] }) => this.item('technology', `source-unread-${id}`, 'SOURCE', `Complete the data of ${kindName} ${id}`, owner, open('Open', application ? 'APPLICATION' : 'SOURCE', application ? kind : id), { detail: gap!.expected ? `${gap!.title}: the developer of the application has to correct the field ${gap!.problem.split(' ')[1]}. It must be ${gap!.expected}` : `${gap!.title}: the list is not complete`, severity: 'HIGH', broken: true })),
      ...(this.views.sources.length === 0 ? [this.item('technology', 'connect', 'SOURCE', 'Connect the cloud and the code', owner, open('Connect', 'SOURCE'), { severity: 'HIGH' })] : [])
    ];
  }

  private owners(): readonly Placed[] {
    const lead = [...this.company.people.values()].find(({ active, roles }) => active && roles.includes('LEAD'));
    const security = this.ownerIn('security') ?? (lead ? { personId: lead.id, subject: lead.subject, name: lead.name } : null);

    return [
      ...AREAS.flatMap(({ id, name }) => {
        const { owner, refusal } = this.company.areas.get(id);

        return owner === null && refusal ? [this.item('security', `area-${id}`, 'AREA', `Choose an owner for ${name}`, security, open('Choose', 'AREA', id), { detail: this.person.roles.includes('LEAD') || refusal.name === this.person.name ? `${refusal.name}: ${refusal.reason}` : '', severity: 'CRITICAL', broken: true })] : [];
      }),
      ...this.company.systems.all().flatMap(({ id, state }) => {
        const hasLeft = state.owner?.personId && !this.company.people.get(state.owner.personId)?.active;

        return hasLeft && !state.closed ? [this.item('technology', `system-${id}`, 'SYSTEM', `Choose an owner for ${state.name}`, security, open('Open', 'SYSTEM', id), { detail: `${state.owner!.name} has left`, severity: 'MEDIUM', broken: true })] : [];
      })
    ];
  }

  /** What exists only for one person: decisions about changes of others, policies to read, and parts of a review. */
  private forMe(): readonly Placed[] {
    const me = { personId: this.person.id, subject: this.person.subject, name: this.person.name };
    const unread = new PolicyViews(this.states).handbook(this.person).filter(({ mustConfirm }) => mustConfirm);

    return [
      ...this.views
        .waitingProposals(this.person)
        .filter(({ mayConfirm }) => mayConfirm)
        .map(({ id, author, items: [first, ...more], important, ownOnly }) => {
          const isQuestion = [first!, ...more].every(({ kind, target, reasons }) => kind === 'SYSTEM' && target !== null && reasons.join() === 'OWN_ANSWERS');
          const isCertain = !important && !ownOnly && more.length === 0 && !isQuestion;
          const title = !isQuestion ? `Decide: ${first!.name}` : more.length === 0 ? `Confirm how important ${first!.name} is` : `Confirm how important ${more.length + 1} systems are`;
          const decision = { id, confirmed: true, comment: null, ownReason: null };

          return this.item('decisions', `proposal-${id}`, 'PROPOSAL', title, me, isCertain ? act('Approve', { kind: 'PROPOSALS', id }, { operation: 'decideProposals', body: { decisions: [decision] } }) : open('Decide', 'PROPOSALS', id), { detail: `${author}${first!.why ? `: ${first!.why}` : ''}`, severity: important ? 'CRITICAL' : 'HIGH' });
        }),
      ...(unread.length > 0 ? [this.item('people', 'confirm', 'POLICY_CONFIRMATION', `Read and confirm ${count(unread.length, 'policy', 'policies')}`, me, open('Read', 'POLICY', unread.length === 1 ? unread[0]!.id : ''), { count: unread.length, severity: 'LOW' })] : []),
      ...this.views.reviews(this.person).work().map(({ reviewId, provider, place, name, number, left, flagged, dueBy }) => this.item('security', `review-${reviewId}-${name}-${number}`, 'ACCESS_REVIEW', number === null ? `Review ${count(left, 'account')}: ${name}` : `Review the access to ${name}`, me, open('Review', 'ACCESS_REVIEW', reviewId), { place: { provider, place, number }, detail: flagged > 0 ? `${flagged} flagged` : '', count: left, severity: 'MEDIUM', dueBy })),
      ...this.views.proposals(this.person.id).map(({ kind, id, name }) => this.item('security', `ownership-${kind}-${id}`, 'OWNERSHIP', `Accept or decline ${name}`, me, open('Open', kind === 'OPERATOR' ? 'SYSTEM' : (kind as Target['kind']), id), { severity: 'HIGH' }))
    ];
  }

  /** What the person asked for. A finding with a request stands with the findings already. */
  private requested(): readonly Placed[] {
    return this.views
      .waitingProposals(this.person)
      .filter(({ mine, mayConfirm, items }) => mine && !mayConfirm && items.every(({ kind }) => kind !== 'CONTROL_DECISION'))
      .map(({ id, items: [first], confirmers, missingRole }) => this.item('decisions', `proposal-${id}`, 'PROPOSAL', first!.name, null, open('Open', 'PROPOSALS', id), { detail: first!.why ?? '', waiting: { reason: 'SECOND_PERSON', names: confirmers, until: null, missingRole } }));
  }
}

function lower(title: string): string {
  return title.charAt(0).toLowerCase() + title.slice(1);
}

function withoutArea({ area: _area, ...item }: Placed): WorkItem {
  return item;
}

/** Running clocks, then what is critical, then the earliest day. */
function inOrder(a: WorkItem, b: WorkItem): number {
  const rank = ({ kind, severity }: WorkItem) => (kind === 'CLOCK' ? 0 : severity === 'CRITICAL' ? 1 : 2);

  return rank(a) - rank(b) || (a.dueAt ?? a.dueBy ?? '9').localeCompare(b.dueAt ?? b.dueBy ?? '9') || Number(b.broken) - Number(a.broken);
}

