import { productOf } from './products.ts';
import type {
  Account,
  Accounts,
  Applicability,
  AssetControl,
  AssetDetail,
  AssetSuggestion,
  AssetSummary,
  CheckAnswer,
  ControlDetail,
  AssetPage,
  Computer,
  ControlState,
  DataDetail,
  DataSummary,
  Estimate,
  EvidenceFile,
  Finding,
  FindingDetail,
  FindingPage,
  Framework,
  Home,
  LinkedRisk,
  MyWork,
  Owner,
  OwnershipProposal,
  PersonDetail,
  PersonSummary,
  ProposalView,
  ReadComputer,
  LinkDraft,
  LinkWork,
  LinkSuggestion,
  RequirementDetail,
  RequirementLinkView,
  RequirementReference,
  RequirementSummary,
  RiskDetail,
  RiskMoney,
  RiskPosition,
  RiskSummary,
  RiskTemplate,
  Responsibility,
  RiskSystem,
  Scope,
  SeenBy,
  StepItem,
  Systems,
  Source,
  SystemDetail,
  SystemSummary,
  Task,
  TaskDetail,
  VendorDetail,
  VendorState,
  VendorSuggestion,
  VendorSummary,
  Week,
  Work
} from '../../../src/model/api.gen.ts';
import { addDays, addMonths, isOver, toDay } from '../../../src/util/calendar.ts';
import { isAboveLimit } from '../../../src/util/rating.ts';
import { statementsOf } from '../../../src/util/policy-text.ts';
import { AREAS, CHECKS, controlOf, CONTROLS, DATA_TEMPLATES, fixesFor, isOfApplication, NIST_TITLES, RISK_TEMPLATES, SCOPE_QUESTIONS, TASK_TEMPLATES, type RequirementDefinition, type Section } from './catalog.ts';
import { READ_COMPUTERS, VENDOR_SUGGESTIONS } from './data.ts';
import { DAY, HOUR, type Repaired, type StoredAsset, type StoredCompletion, type StoredLink } from './Company.ts';
import { gapsOf, recoveryOf, restoreTargets } from './recovery.ts';
import { ReviewViews } from './reviewViews.ts';
import { WorkViews } from './workViews.ts';
import { IncidentViews } from './incidentViews.ts';
import { locationOf } from './locations.ts';
import { exampleKey, sha256 } from './ledger.ts';
import { isReader, PEOPLE, type ExamplePerson } from './people.ts';
import { nextStepOf } from './nextStep.ts';
import { PolicyViews } from './policyViews.ts';
import { Rejection } from './rejection.ts';
import { isPresent, States, worst } from './states.ts';

const WEEKS = 26;
const INDEPENDENT_CHECK = 'independent-check';

const MOST_FROM_ONE_NAME = 2;
const MOST_FINDINGS = 100;
type ExampleLink = Pick<RequirementLinkView, 'controlId' | 'needed' | 'origin'>;
const MOST_PLACES = 200;
const PAGE = { usual: 100, most: 500 };
const READER = { ...PEOPLE.dana } as ExamplePerson;

/** Somebody dangerous waits less. The lengths start at the due date, or today when it is over. */
function moreTimeFor({ severity, dueBy }: Finding, now: number): NonNullable<FindingDetail['moreTime']> {
  const today = toDay(now);
  const start = dueBy > today ? dueBy : today;
  const all = { DAYS_3: addDays(start, 3), WEEK_1: addDays(start, 7), WEEKS_2: addDays(start, 14), MONTH_1: addMonths(start, 1), MONTHS_3: addMonths(start, 3) };
  const lengths = { CRITICAL: ['DAYS_3', 'WEEK_1'], HIGH: ['WEEK_1', 'WEEKS_2', 'MONTH_1'], MEDIUM: ['WEEKS_2', 'MONTH_1', 'MONTHS_3'], LOW: ['WEEKS_2', 'MONTH_1', 'MONTHS_3'] } as const;

  return { from: addDays(today, 1), until: addMonths(today, 12), options: lengths[severity].map((length) => ({ length, until: all[length] })) };
}

/** A correction has no control of its own and belongs to security. */
function areaOfTask(topic: string): Task['areaId'] {
  return TASK_TEMPLATES.some((template) => template.topic === topic) ? controlOf(`task.${topic}`).owner : 'security';
}

function pageOf(query: URLSearchParams): { readonly from: number; readonly to: number } {
  const from = Number(query.get('offset') ?? 0);

  return { from, to: from + Math.min(Number(query.get('limit') ?? PAGE.usual), PAGE.most) };
}

/** The answers of the pages about assets, systems, risks, controls and requirements. */
export class Views {
  readonly states: States;
  readonly sources: readonly Source[];
  /** Changes that wait for a second person, as one viewer sees them. */
  private readonly proposalsFor: (viewer: ExamplePerson) => readonly ProposalView[];

  constructor(states: States, sources: readonly Source[], proposalsFor: (viewer: ExamplePerson) => readonly ProposalView[] = () => []) {
    this.states = states;
    this.sources = sources;
    this.proposalsFor = proposalsFor;
  }

  waitingProposals(viewer: ExamplePerson): readonly ProposalView[] {
    return this.proposalsFor(viewer);
  }

  private get company() {
    return this.states.company;
  }

  private get now() {
    return this.states.now;
  }

  home(person: ExamplePerson): Home {
    const audits = this.inUse().flatMap(({ id, name }) => {
      const { periodFrom: from, periodTo: to } = this.company.scope(id);

      return to && !isOver(to, this.now) ? [{ frameworkId: id, name, from, to }] : [];
    });

    return {
      work: this.work(person),
      controls: this.states.counts(this.states.controls().map(({ status }) => status)),
      audits: audits.toSorted((a, b) => a.to.localeCompare(b.to)),
      checkpoint: this.sources.length > 0 ? { sequence: 1841, hash: sha256('checkpoint'), createdAt: this.time(16 * HOUR), timestamped: true } : null,
      serverKeyId: exampleKey('server').keyId
    };
  }

  myWork(person: ExamplePerson): MyWork {
    const mine = this.ownSystems(person);
    const findings = this.states.findings().filter(({ owner }) => owner?.subject === person.subject);

    return {
      work: this.work(person),
      findings: findings.slice(0, MOST_FINDINGS),
      findingCount: findings.length,
      responsibilities: this.responsibilitiesOf(person.id),
      tasks: this.tasks(person).filter(({ owner, closed }) => owner?.personId === person.id && !closed),
      systems: mine,
      vendors: this.vendors().filter(({ owner }) => owner?.subject === person.subject),
      proposals: this.proposals(person.id),
      policiesToConfirm: this.company.policies.all().filter(({ versions, readers, retirement }) => !retirement && versions[0]?.mustRead && !readers.has(person.subject)).length,
      reviews: this.reviews(person).work()
    };
  }

  /** Everything to do, in one order for everybody. */
  work(person: ExamplePerson): Work {
    return new WorkViews(this, person).work();
  }

  reviews(person: ExamplePerson): ReviewViews {
    return new ReviewViews(this.states, person);
  }

  incidents(person: ExamplePerson | null = null): IncidentViews {
    return new IncidentViews(this.states, (id) => this.task(id, person));
  }

  /** Systems that a person answers for or runs. */
  private ownSystems({ subject }: ExamplePerson): readonly SystemSummary[] {
    return this.systems().filter(({ owner, operator }) => owner?.subject === subject || operator?.subject === subject);
  }

  /** Asked with every page, so it looks at the records themselves. */
  isOwner({ id, subject }: ExamplePerson): boolean {
    const { areas, data, systems, assets, controlOwners, tasks, risks, vendors, policies } = this.company;
    const owners = [
      ...data.all().map(({ state }) => state.owner),
      ...systems.all().flatMap(({ state }) => (state.closed ? [] : [state.owner, state.operator])),
      ...[...assets.values()].map(({ ownOwner }) => ownOwner),
      ...[...controlOwners.values()].map(({ owner }) => owner),
      ...[...tasks.values()].map(({ owner }) => owner),
      ...risks.all().map(({ state }) => state.owner),
      ...vendors.all().map(({ state }) => state.owner),
      ...policies.all().map(({ versions }) => versions[0]?.owner)
    ];

    return areas.of(id).length > 0 || owners.some((owner) => owner?.subject === subject && owner.personId === id);
  }

  /** An owner sees only what is theirs. */
  listSystems(person: ExamplePerson): Systems {
    const systems = isReader(person) ? this.systems() : this.ownSystems(person);
    const assets = [...this.company.assets.values()].filter(isPresent);

    return { systems, assets: assets.length, unsorted: assets.filter(({ systemId }) => systemId === null).length };
  }

  /** What is broken comes first, then the names in order. */
  listAssets(query: URLSearchParams, person: ExamplePerson): AssetPage {
    const system = query.get('systemId');
    const words = (query.get('q') ?? '').toLowerCase();
    const mine = isReader(person) ? null : new Set(this.ownSystems(person).map(({ id }) => id));
    const fails = (asset: StoredAsset) => isPresent(asset) && this.states.answers(asset).some(([, { status }]) => status === 'BROKEN');
    const found = [...this.company.assets.values()]
      .filter((asset) => (system === null || asset.systemId === system) && (mine === null || asset.systemId === null || mine.has(asset.systemId)))
      .filter((asset) => query.get('unsorted') !== 'true' || (asset.systemId === null && isPresent(asset)))
      .filter((asset) => query.get('failing') !== 'true' || fails(asset))
      .filter(({ name }) => name.toLowerCase().includes(words))
      .toSorted((a, b) => Number(isPresent(b)) - Number(isPresent(a)) || Number(fails(b)) - Number(fails(a)) || a.name.localeCompare(b.name));
    const { from, to } = pageOf(query);

    return { total: found.length, assets: found.slice(from, to).map((asset) => this.asset(asset)) };
  }

  listFindings(query: URLSearchParams): FindingPage {
    const words = (query.get('q') ?? '').toLowerCase();
    const found = this.states
      .findings()
      .filter(({ controlId, systemId }) => [null, controlId].includes(query.get('controlId')) && [null, systemId].includes(query.get('systemId')))
      .filter(({ action, assetName, systemName }) => [action, assetName, systemName].some((name) => name?.toLowerCase().includes(words)));
    const { from, to } = pageOf(query);

    return { total: found.length, findings: found.slice(from, to) };
  }

  assetDetail(id: string): AssetDetail {
    const asset = this.company.asset(id);
    const system = asset.systemId ? this.company.systems.get(asset.systemId) : null;
    const rule = system?.rules.find(({ value }) => asset.name.startsWith(value)) ?? (system ? { kind: 'ASSET' as const, sourceId: null, value: asset.name } : null);

    return {
      summary: this.asset(asset),
      revision: asset.revision,
      systemName: system?.name ?? null,
      rule,
      separate: asset.separate,
      note: asset.note,
      suggestedOwner: asset.suggestedOwner ?? null,
      controls: this.assetControls(asset),
      seenBy: this.seenBy(asset),
      joinedBy: asset.separate ? null : (asset.joinedBy ?? null),
      risks: this.risksOf((systems) => asset.systemId !== null && systems.includes(asset.systemId)),
      history: asset.events,
      waiting: this.states.waitingFor('ASSET', id)
    };
  }

  systemDetail(id: string): SystemDetail {
    const state = this.company.systems.get(id);
    const findings = this.states.findings().filter(({ systemId }) => systemId === id);

    return {
      id,
      state,
      summary: this.system(id),
      importance: this.states.systemImportance(id),
      findings: findings.slice(0, MOST_FINDINGS),
      findingCount: findings.length,
      vendors: this.vendors().filter((vendor) => state.vendors.includes(vendor.id)),
      risks: this.risksOf((systems) => systems.includes(id)),
      history: this.company.systems.history(id),
      recovery: recoveryOf(this.states, id),
      waiting: this.states.waitingFor('SYSTEM', id)
    };
  }

  /** @param item which of the failed ones the fixes name */
  /** What was broken, and which source saw that it is not any more. Nothing is left to do. */
  private repaired({ finding, repair }: Repaired, person: ExamplePerson): FindingDetail {
    const asset = this.company.asset(finding.assetId);

    return { finding: { ...finding, state: 'FIXED' }, title: CHECKS.find(({ id }) => id === finding.checkId)!.title, fixes: [], recheck: [], care: null, fixesFor: null, failedItems: [], seenBy: this.seenBy(asset), exception: null, requirements: isReader(person) ? this.references(finding.controlId) : null, waiting: null, mayAct: false, moreTime: null, fixed: repair };
  }

  finding(id: string, person: ExamplePerson, item: string | null = null): FindingDetail {
    const finding = this.states.findings().find((item) => item.id === id);

    const repaired = this.company.repaired.get(id);

    if (!finding && repaired && item === null) return this.repaired(repaired, person);
    if (!finding) throw new Rejection(404, 'FINDING_NOT_FOUND', 'Nothing is broken here any more');

    const asset = this.company.asset(finding.assetId);
    const check = CHECKS.find((item) => item.id === finding.checkId)!;
    const failedItems = asset.controls[finding.controlId]?.failed ?? [];
    const mayAct = finding.owner?.subject === person.subject || (person.roles.includes('LEAD') && !finding.owner?.subject);
    const mayAsk = mayAct || person.roles.includes('LEAD');
    const named = item ?? failedItems[0] ?? null;

    if (item !== null && !failedItems.includes(item)) throw new Rejection(404, 'ITEM_NOT_FOUND', 'It does not fail any more');

    return {
      finding,
      title: check.title,
      fixes: fixesFor(check.id, named ?? asset.name),
      recheck: [{ name: 'Command', kind: 'CODE', language: 'SHELL', text: '# Every database in this region\naws rds describe-db-instances --region <region>' }],
      care: check.care,
      fixesFor: named,
      failedItems,
      seenBy: this.seenBy(asset),
      exception: this.states.decision(finding.controlId, asset) ?? this.proposal(finding),
      requirements: !isReader(person) ? null : this.references(finding.controlId),
      waiting: this.states.waitingFor('FINDING', `${finding.assetId}/${finding.controlId}`),
      mayAct,
      moreTime: mayAsk && finding.state === 'OPEN' ? moreTimeFor(finding, this.now) : null,
      fixed: null
    };
  }

  data(): readonly DataSummary[] {
    return this.company.data.all().filter(({ state }) => !state.closed).map(({ id }) => this.kindOfData(id));
  }

  dataDetail(id: string): DataDetail {
    return { summary: this.kindOfData(id), history: this.company.data.history(id) };
  }

  private kindOfData(id: string): DataSummary {
    const state = this.company.data.get(id);
    const className = this.company.method.classes.find((item) => item.id === state.dataClass)?.name ?? '';
    const areaId = DATA_TEMPLATES.find((item) => item.id === id)?.owner ?? 'contracts';

    return {
      id,
      ...state,
      areaId,
      owner: this.states.ownerIn(areaId, state.owner),
      ownOwner: state.owner,
      className,
      systems: this.company.systems.all().filter((item) => !item.state.closed && item.state.data.includes(id)).map((item) => ({ id: item.id, name: item.state.name })),
      vendors: this.company.vendors.all().filter((item) => item.state.exit === null && item.state.data.includes(id)).map((item) => ({ id: item.id, name: item.state.name })),
      waiting: this.states.waitingFor('DATA', id)
    };
  }

  frameworks(): readonly Framework[] {
    return this.company.frameworks.map(({ id, name, version, applicabilityStatement, sections }) => {
      const { inUse, periodFrom, periodTo, sections: chosen } = this.company.scope(id);
      const inScope = sections.filter((section) => !section.optional || (inUse && chosen.includes(section.id)));
      const statuses = inUse ? inScope.flatMap((section) => section.requirements.map((item) => this.states.requirement(id, item.id, this.linksOf(id, item).filter(({ needed }) => needed).map(({ controlId }) => controlId)))) : [];
      const relevant = statuses.filter((status) => status !== 'NOT_APPLICABLE');

      return {
        id,
        name,
        version,
        inUse,
        hasApplicabilityStatement: applicabilityStatement,
        requirements: inScope.reduce((sum, section) => sum + section.requirements.length, 0),
        counts: inUse ? this.states.counts(relevant) : null,
        gaps: inUse ? relevant.filter((status) => status !== 'PROVEN' && status !== 'NOTHING_TO_CHECK').length : null,
        periodFrom,
        periodTo,
        waiting: this.states.waitingFor('SCOPE', id)
      };
    });
  }

  /** Who answers for what. An asset has a line only with an owner of its own. */
  responsibilities(): readonly Responsibility[] {
    const line = (kind: Responsibility['kind'], id: string, name: string, owner: Owner | null, ownOwner: Owner | null, doneBy: Owner | null = null, machine = false): Responsibility => ({ kind, id, name, owner, ownOwner, doneBy: doneBy?.personId === owner?.personId ? null : doneBy, machine });

    return [
      ...AREAS.map(({ id, name }) => line('AREA', id, name, this.company.areas.ownerOf(id), this.company.areas.ownerOf(id))),
      ...this.data().map(({ id, name, owner, ownOwner }) => line('DATA', id, name, owner, ownOwner)),
      ...this.systems().map(({ id, name, owner, ownOwner, operator }) => line('SYSTEM', id, name, owner, ownOwner, operator)),
      ...[...this.company.assets.values()].filter(({ ownOwner }) => ownOwner !== null).map(({ id, name, ownOwner }) => line('ASSET', id, name, ownOwner, ownOwner)),
      ...this.states.controls().map(({ id, title, owner, ownOwner, doneBy, behind }) => line('CONTROL', id, title, owner, ownOwner, doneBy, behind === 'MACHINE')),
      ...this.risks().map(({ id, title, owner, ownOwner }) => line('RISK', id, title, owner, ownOwner)),
      ...this.vendors().map(({ id, name, owner, ownOwner }) => line('VENDOR', id, name, owner, ownOwner)),
      ...this.company.policies.all().filter(({ versions, retirement }) => versions.length > 0 && !retirement).map(({ id, versions: [version] }) => line('POLICY', id, version!.text.title, version!.owner, version!.owner, { personId: null, subject: version!.approver.subject, name: version!.approver.name }))
    ];
  }

  private responsibilitiesOf(personId: string): readonly Responsibility[] {
    return this.responsibilities().filter(({ owner, doneBy }) => owner?.personId === personId || doneBy?.personId === personId);
  }

  vendors(): readonly VendorSummary[] {
    return this.company.vendors.all().filter(({ state }) => state.exit === null).map(({ id }) => this.vendor(id));
  }

  vendorSuggestions(): readonly VendorSuggestion[] {
    const known = this.company.vendors.all().map(({ state }) => state.name);

    return VENDOR_SUGGESTIONS.filter(({ id, name, sourceId }) => !this.company.ignoredVendors.has(id) && !known.includes(name) && this.sources.some((source) => source.id === sourceId));
  }

  vendorDetail(id: string): VendorDetail {
    const kind = this.company.vendorKinds.get(id);

    return {
      summary: this.vendor(id),
      state: this.vendorState(id),
      importance: this.states.vendorImportance(id),
      runs: this.company.systems.all().filter(({ state }) => state.vendors.includes(id)).map(({ id: system, state }) => ({ id: system, name: state.name })),
      sources: this.sources.filter((source) => source.kind === kind),
      history: this.company.vendors.history(id)
    };
  }

  /** A file can be erased after the vendor was saved. */
  private vendorState(id: string): VendorState {
    const { agreement, assurances, ...state } = this.company.vendors.get(id);
    const now = <T extends { readonly file: EvidenceFile | null }>(document: T): T => ({ ...document, file: document.file && this.company.contents.file(document.file.hash) });

    return { ...state, agreement: agreement && now(agreement), assurances: assurances.map((assurance) => ({ ...assurance, proof: now(assurance.proof) })) };
  }

  riskTemplates(): readonly RiskTemplate[] {
    const systems = this.company.systems.ids().slice(0, 1);

    return RISK_TEMPLATES.map(({ id, title, description, first, protections, question, blind }) => ({ id, title, description, first, systems, protections, question, blind }));
  }

  risks(): readonly RiskSummary[] {
    return this.states.once('risks', () => this.company.risks.all().filter(({ state }) => !state.closed).map(({ id }) => this.risk(id)));
  }

  riskDetail(id: string): RiskDetail {
    const template = RISK_TEMPLATES.find((item) => item.id === this.company.riskTemplates.get(id));

    return {
      summary: this.risk(id),
      state: this.company.risks.get(id),
      systems: this.riskSystems(id),
      method: this.states.method(),
      decider: this.company.decider,
      blind: template?.blind ?? null,
      yearly: yearlyOf(this.company.risks.get(id).money, this.position(id).proven),
      history: this.company.risks.history(id)
    };
  }

  controlDetail(id: string, person: ExamplePerson | null = null): ControlDetail {
    const { objective, checks } = controlOf(id);
    const summary = this.states.summary(id);
    const failing = this.states.findings().filter(({ controlId }) => controlId === id);
    const task = id.startsWith('task.') && this.company.tasks.has(id.slice(5)) ? this.task(id.slice(5), person) : null;

    return {
      summary,
      objective,
      places: this.states.places(id).toSorted((a, b) => Number(b.answer.status === 'BROKEN') - Number(a.answer.status === 'BROKEN')).slice(0, MOST_PLACES).map(({ asset, answer }) => ({
        assetId: asset.id,
        assetName: asset.name,
        systemId: asset.systemId,
        systemName: asset.systemId ? this.company.systems.get(asset.systemId).name : null,
        status: answer.status,
        note: this.states.decision(id, asset)?.reason ?? answer.note ?? null,
        findingId: failing.find(({ assetId }) => assetId === asset.id)?.id ?? null
      })),
      weeks: weeksOf(summary.status, this.now),
      checks: checks.map((check) => ({ checkId: check.id, title: check.title, status: summary.status, reason: null, expression: check.expression, observationId: null, observedAt: null })),
      revision: this.company.controlOwners.get(id)?.revision ?? 0,
      nextStep: nextStepOf(id, { states: this.states, sources: this.sources, policies: new PolicyViews(this.states).list(), records: this.failingRecords(id), task, restoreTask: this.company.tasks.has('restore-test') ? this.task('restore-test', person) : null }),
      decisions: this.states.decisions().filter((decision) => decision.controlId === id && !decision.closed),
      requirements: this.references(id),
      statements: this.statementsFor(id),
      risks: this.risksOf((_systems, controls) => controls.includes(id)),
      drafts: this.linkDrafts((draft) => draft.controlId === id),
      nist: (controlOf(id).nist ?? []).map((code) => ({ code, title: NIST_TITLES.get(code)! })),
      suggestions: this.suggestions(id),
      waiting: this.states.waitingFor('CONTROL', id)
    };
  }

  /** Requirements in scope with a code of the control. An enhancement belongs to its main code. */
  private suggestions(controlId: string): readonly LinkSuggestion[] {
    const codes = (controlOf(controlId).nist ?? []).flatMap((code) => [code, code.split('(')[0]!]);

    return this.inUse().flatMap(({ id: frameworkId, name: frameworkName, sections }) =>
      sections.flatMap(({ requirements }) =>
        requirements.flatMap((definition) => {
          const { id: requirementId, summary, nist = [] } = definition;
          const key = `${frameworkId}/${requirementId}`;
          const linked = this.linksOf(frameworkId, definition).find((link) => link.controlId === controlId);
          const decided = [`${key}/${controlId}`, `${key}/${controlId}/ready`].some((id) => this.company.links.has(id));

          if (!nist.some((code) => codes.includes(code)) || (!linked && decided)) return [];

          return [{ frameworkId, frameworkName, requirementId, summary, needed: linked?.needed ?? null, waiting: this.states.waitingFor('LINK', `${key}/${controlId}`) !== null }];
        })
      )
    );
  }

  /** Where controls still have no requirement. */
  linkWork(query: URLSearchParams): LinkWork {
    const application = query.get('application');
    const items = CONTROLS.filter(({ id }) => application === null || id.startsWith(`${application}.`)).map(({ id, title, objective, nist = [] }) => ({
      id,
      title,
      objective,
      reportedByApplication: isOfApplication(id),
      nist: nist.map((code) => ({ code, title: NIST_TITLES.get(code)! })),
      requirements: this.references(id),
      suggestions: this.suggestions(id).filter(({ needed }) => needed === null),
      drafts: this.linkDrafts((draft) => draft.controlId === id)
    }));
    const unlinked = items.filter(({ requirements }) => requirements.length === 0);

    return {
      controls: items.length,
      linked: items.length - unlinked.length,
      suggested: unlinked.filter(({ suggestions }) => suggestions.length > 0).length,
      open: unlinked.filter(({ suggestions, drafts }) => suggestions.length + drafts.length === 0).length,
      drafts: items.flatMap(({ drafts }) => drafts).filter(({ requirementId }) => requirementId !== null).length,
      items: items.toSorted((a, b) => Math.sign(a.requirements.length) - Math.sign(b.requirements.length))
    };
  }

  /** What fails in the lists of the company. */
  private failingRecords(id: string): readonly StepItem[] {
    const item = (kind: StepItem['target']['kind'], itemId: string, name: string, action: string, owner: Owner | null, ownOwner: Owner | null, detail: string | null = null): StepItem => ({ target: { kind, id: itemId }, name, action, detail, fixes: [], care: null, owner, ownOwner, since: null, waiting: false });

    switch (id) {
      case 'governance.vendor-register':
        return this.vendors().flatMap(({ id: vendor, name, owner, ownOwner, needs }) => needs.filter(({ status }) => status === 'BROKEN').slice(0, 1).map(({ kind }) => item('VENDOR', vendor, name, `Add the ${NEEDS[kind]}`, owner, ownOwner)));
      case 'governance.asset-inventory':
        return this.listAssets(new URLSearchParams({ unsorted: 'true' }), READER).assets.map(({ id: asset, name, place }) => item('ASSET', asset, name, 'Assign a system', null, null, place));
      case 'access.leavers':
        return this.people().filter(({ attention }) => attention.includes('LEFT_BUT_OPEN')).map(({ id: person, name, accounts }) => item('PERSON', person, name, 'Close the open accounts', null, null, `${accounts.filter(({ state }) => state === 'ACTIVE').length} open`));
      case 'access.account-owners':
        return this.accounts().strays.map(({ account }) => item('ACCOUNTS', account.id, account.login, 'Assign the account', null, null, account.place));
      default:
        return this.states.failures(id) ?? [];
    }
  }

  requirements(frameworkId: string): readonly RequirementSummary[] {
    return this.frameworkInUse(frameworkId).sections.flatMap((section) => section.requirements.map((item) => this.requirement(frameworkId, section, item)));
  }

  requirementDetail(frameworkId: string, id: string): RequirementDetail {
    const framework = this.framework(frameworkId);
    const section = framework.sections.find(({ requirements }) => requirements.some((item) => item.id === id));
    const definition = section?.requirements.find((item) => item.id === id);

    if (!section || !definition) throw new Rejection(404, 'REQUIREMENT_NOT_FOUND', 'There is no such requirement');

    const links = this.linksOf(frameworkId, definition);
    const turnedOff = this.readyLinks(definition).filter(({ controlId }) => this.company.isOff(`${frameworkId}/${id}/${controlId}`));

    return {
      frameworkId,
      frameworkName: framework.name,
      requirement: this.requirement(frameworkId, section, definition),
      excludable: section.excludable,
      findings: this.states.findings().filter(({ controlId, systemId }) => systemId !== null && this.company.systems.get(systemId).audited && links.some((link) => link.needed && link.controlId === controlId)),
      links: links.map((link) => this.linkView(link, link.origin === 'XGRC' ? null : this.company.links.get(`${frameworkId}/${id}/${link.controlId}`)!, this.company.links.get(`${frameworkId}/${id}/${link.controlId}/ready`)?.revision ?? 0)),
      turnedOff: turnedOff.map((link) => this.linkView(link, this.company.links.get(`${frameworkId}/${id}/${link.controlId}/ready`)!, 0)),
      drafts: this.linkDrafts((draft) => draft.frameworkId === frameworkId && draft.requirementId === id),
      risks: this.risksOf((_systems, controls) => links.some(({ controlId }) => controls.includes(controlId))),
      waiting: [this.states.waitingFor('REQUIREMENT', `${frameworkId}/${id}`)].filter((waiting) => waiting !== null)
    };
  }

  scope(id: string): Scope {
    const { name, sections } = this.framework(id);
    const { revision, sections: chosen, exclusions, periodFrom, periodTo, inUse } = this.company.scope(id);

    return {
      frameworkId: id,
      frameworkName: name,
      inUse,
      revision,
      sections: sections.map((section) => ({
        id: section.id,
        title: section.title,
        optional: section.optional,
        chosen: !section.optional || chosen.includes(section.id),
        excludable: section.excludable,
        uncovered: section.requirements.filter(({ needs = [], helps = [] }) => needs.length + helps.length === 0).length
      })),
      exclusions,
      questions: SCOPE_QUESTIONS.flatMap(({ id: questionId, text, whenNo }) => {
        const answer = whenNo.find(({ frameworkId }) => frameworkId === id);

        return answer ? [{ id: questionId, text, exclusions: answer.requirements.map((requirementId) => ({ requirementId, reason: answer.reason })) }] : [];
      }),
      periodFrom,
      periodTo,
      waiting: this.states.waitingFor('SCOPE', id)
    };
  }

  private inUse() {
    return this.company.frameworks.filter(({ id }) => this.company.scope(id).inUse);
  }

  applicability(frameworkId: string): Applicability {
    if (!this.framework(frameworkId).applicabilityStatement) throw new Rejection(409, 'NO_STATEMENT', 'This framework has no statement of applicability');

    const lines = this.frameworkInUse(frameworkId)
      .sections.filter(({ excludable }) => excludable)
      .flatMap((section) => section.requirements.map((item) => this.requirement(frameworkId, section, item)))
      .map(({ id, summary, exclusion, controls }) => {
        const risks = this.risksOf((_systems, protections) => controls.some(({ controlId }) => protections.includes(controlId)));

        return { requirementId: id, summary, applies: exclusion === null, reason: exclusion ?? (risks.length > 0 ? 'It makes risks of the company smaller' : 'Nothing speaks against it'), controls, risks };
      });
    const digest = sha256(JSON.stringify(lines.map(({ requirementId, applies, reason }) => [requirementId, applies, reason])));
    const { approval } = this.company;
    const approved = approval?.frameworkId === frameworkId && approval.digest === digest;

    return {
      frameworkId,
      revision: this.company.scope(frameworkId).revision,
      digest,
      approved,
      changedSinceApproval: approval !== null && !approved,
      approvedBy: approval?.by.person ?? null,
      approvedAt: approval ? new Date(approval.by.at).toISOString() : null,
      lines
    };
  }

  people(): readonly PersonSummary[] {
    const findings = this.states.findings();

    return [...this.company.people.values()].map((person) => {
      const { id, name, email, roles, subject, active, leftOn, erased, engineer, githubName } = person;
      const { book } = this.company;
      const owns = this.owned(id);

      return { id, name, email, signedIn: subject !== null, active, roles, looksAfter: owns.length, openFindings: findings.filter(({ owner }) => owner?.personId === id).length, engineer, githubName, leftOn, erased, accounts: book.accountsOf(id).map((account) => book.view(account)), attention: book.attentionTo(person), sameAs: book.sameAs(person), uncertain: subject === null && email === null && !erased };
    });
  }

  person(id: string): PersonDetail {
    const summary = this.people().find((item) => item.id === id);

    if (!summary) throw new Rejection(404, 'PERSON_NOT_FOUND', 'There is no such person');

    return { summary, owns: this.owned(id), findings: this.states.findings().filter(({ owner }) => owner?.personId === id), tasks: this.tasks(null).filter(({ owner }) => owner?.personId === id), waiting: this.states.waitingFor('PERSON', id), responsibilities: this.responsibilitiesOf(id), computers: this.computers().filter(({ holder, returnedOn }) => holder?.personId === id && returnedOn === null), readComputers: this.readComputers().filter(({ computerId, person }) => computerId === null && person?.personId === id) };
  }

  computers(): readonly Computer[] {
    return [...this.company.computers.values()].map((computer) => ({ ...computer, holderWorksHere: computer.holder === null || (this.company.people.get(computer.holder?.personId ?? '')?.active ?? true) }));
  }

  /** Joined by the serial number and the address, as the server does it. */
  readComputers(): readonly ReadComputer[] {
    const records = [...this.company.computers.values()];
    const people = this.people();

    return READ_COMPUTERS.map(({ number, model, serialNumber, email, silentDays = 0, reading }) => {
      const record = records.find((computer) => computer.serialNumber === serialNumber);
      const person = people.find((item) => item.email === email);
      const lastContactAt = new Date(this.now - silentDays * DAY - HOUR).toISOString();
      const isFromBefore = record !== undefined && (record.wipedOn ?? record.returnedOn ?? record.issuedOn ?? '') >= toDay(Date.parse(lastContactAt));

      return {
        id: `read-${number}`,
        computerId: record?.id ?? null,
        model,
        serialNumber,
        person: person ? { personId: person.id, subject: null, name: person.name } : null,
        email,
        personWorksHere: isFromBefore || (person?.active ?? true),
        assigned: record !== undefined || person !== undefined,
        named: true,
        recordable: true,
        readings: [{ sourceId: 'fleet', tool: 'Fleet', platform: 'macos', osVersion: 'macOS 15.2', osAccepted: 'yes', diskEncryption: 'on', screenLock: 'on', lastContactAt, silent: silentDays > 30, ...reading }]
      };
    });
  }

  accounts(): Accounts {
    const { strays, shared, places } = this.company.book.all((id) => {
      const { name, subject } = this.company.people.get(id)!;

      return { personId: id, subject, name };
    });
    const withWaiting = <T extends { readonly account: Account }>(item: T) => ({ ...item, waiting: this.states.waitingFor('ACCOUNT', item.account.id) });

    return { strays: strays.map(withWaiting), shared: shared.map(withWaiting), places };
  }

  tasks(person: ExamplePerson | null): readonly Task[] {
    return [...this.company.tasks.keys()].map((id) => this.task(id, person));
  }

  taskDetail(id: string, person: ExamplePerson): TaskDetail {
    return { task: this.task(id, person), template: TASK_TEMPLATES.find(({ topic }) => topic === id) ?? null, completions: this.company.task(id).completions.map((completion) => this.completion(completion)), restoreTargets: restoreTargets(this.states, id) };
  }

  blind(sourceId: string): readonly ControlState[] {
    const ids = new Set([...this.company.assets.values()].filter(({ seen }) => sourceId in seen).flatMap((asset) => this.states.answers(asset).filter(([, { status }]) => status === 'UNKNOWN' || status === 'STALE').map(([id]) => id)));

    return [...ids].map((id) => this.state(id));
  }

  controlStates(matches: (id: string) => boolean): readonly ControlState[] {
    return CONTROLS.filter(({ id }) => matches(id)).map(({ id }) => this.state(id));
  }

  references(controlId: string): readonly RequirementReference[] {
    return this.inUse().flatMap(({ id, name, sections }) =>
      sections.flatMap(({ requirements }) =>
        requirements.filter((item) => this.linksOf(id, item).some((link) => link.controlId === controlId)).map((item) => ({ frameworkId: id, frameworkName: name, requirementId: item.id }))
      )
    );
  }

  private systems(): readonly SystemSummary[] {
    return this.states.once('systems', () => this.company.systems.all().filter(({ state }) => !state.closed).map(({ id }) => this.system(id)));
  }

  private system(id: string): SystemSummary {
    const { name, purpose, operator, audited, data, impact } = this.company.systems.get(id);
    const own = (this.states.assetsBySystem().get(id) ?? []).filter(isPresent);
    const statuses = own.map((asset) => this.states.answers(asset).map(([, { status }]) => status));
    const risks = this.risksOf((systems) => systems.includes(id));

    return {
      id,
      name,
      purpose,
      owner: this.states.ownerOfSystem(id),
      ownOwner: this.company.systems.get(id).owner,
      operator,
      targets: impact && { mtdMinutes: impact.mtdMinutes, rtoMinutes: impact.rtoMinutes, rpoMinutes: impact.rpoMinutes },
      recoveryGaps: gapsOf(this.states, id),
      importance: this.states.systemImportance(id).importance,
      audited,
      assetCount: own.length,
      failing: statuses.filter((all) => all.includes('BROKEN')).length,
      controls: this.states.counts(statuses.flat()),
      data: this.states.dataTags(data),
      risks: risks.length,
      risksAboveLimit: risks.filter(({ aboveLimit }) => aboveLimit).length,
      waiting: this.states.waitingFor('SYSTEM', id)
    };
  }

  private asset(asset: StoredAsset): AssetSummary {
    const { id, name, detail = null, types, place, systemId, seen } = asset;

    return {
      id,
      name,
      detail,
      types,
      place,
      location: locationOf(asset),
      state: asset.retired ? 'RETIRED' : (asset.state ?? 'IN_USE'),
      sources: Object.keys(seen).map((sourceId) => {
        const kind = this.sources.find((source) => source.id === sourceId)?.kind ?? 'aws';

        return { sourceId, kind, kindName: productOf(kind) };
      }),
      systemId,
      owner: this.states.ownerIn('technology', asset.ownOwner ?? (systemId ? this.company.systems.get(systemId).owner : null)),
      ownOwner: asset.ownOwner,
      importance: systemId ? this.states.systemImportance(systemId).importance : 'NOT_RATED',
      controls: this.states.answers(asset).map(([controlId, { status }]) => ({ controlId, title: controlOf(controlId).title, status })),
      suggestion: systemId === null ? this.suggest(asset) : null
    };
  }

  suggest(asset: StoredAsset): AssetSuggestion | null {
    const start = /^[a-z0-9]+-/.exec(asset.name)?.[0];

    if (!start) return null;

    const known = this.company.systems.all().find(({ state }) => state.rules.some(({ value }) => asset.name.startsWith(value)));
    const alike = [...this.company.assets.values()].filter((other) => other.systemId === null && other.name.startsWith(start));

    if (known) return { systemId: known.id, systemName: known.state.name, reason: `The name starts with "${start}"`, similar: alike.length - 1 };
    if (alike.length < MOST_FROM_ONE_NAME) return null;

    return { systemId: null, systemName: start.charAt(0).toUpperCase() + start.slice(1, -1), reason: `${alike.length} names start with "${start}"`, similar: alike.length - 1 };
  }

  private assetControls(asset: StoredAsset): readonly AssetControl[] {
    return this.states.answers(asset).map(([controlId, answer]) => {
      const decision = this.states.decision(controlId, asset);
      const finding = this.states.findings().find((item) => item.assetId === asset.id && item.controlId === controlId);
      const seen = answer.status !== 'UNKNOWN' && answer.status !== 'NOTHING_TO_CHECK';

      return { controlId, title: controlOf(controlId).title, status: answer.status, note: decision?.reason ?? answer.note ?? null, checkedAt: seen ? this.time((answer.status === 'STALE' ? 74 : 2) * HOUR) : null, findingId: finding?.id ?? null, decision, checks: this.checkAnswers(asset, controlId) };
    });
  }

  private checkAnswers(asset: StoredAsset, controlId: string): readonly CheckAnswer[] {
    const answer = asset.controls[controlId];

    return controlOf(controlId)
      .checks.filter(({ id }, index) => (answer?.check ? id === answer.check : index === 0))
      .map(({ id, title, expression }) => ({ checkId: id, title, status: answer!.status, reason: null, expression, observationId: observationId(asset.id, id), observedAt: this.time(2 * HOUR) }));
  }

  private seenBy({ seen, name, joinedBy }: StoredAsset): readonly SeenBy[] {
    return Object.entries(seen).map(([sourceId, sees]) => {
      const source = this.sources.find(({ id }) => id === sourceId);

      return { sourceId, kind: source?.kind ?? 'aws', kindName: productOf(source?.kind ?? 'aws'), name, identity: joinedBy ?? `${sourceId}/${name}`, sees, lastSeenAt: source?.lastObservedAt ?? this.time(0), silent: source?.silent ?? false };
    });
  }

  private vendor(id: string): VendorSummary {
    const { name, purpose, owner } = this.company.vendors.get(id);

    return { id, name, purpose, owner: this.states.ownerIn('contracts', owner), ownOwner: owner, importance: this.states.vendorImportance(id).importance, sourceKind: this.company.vendorKinds.get(id) ?? null, needs: this.states.needs(id), waiting: this.states.waitingFor('VENDOR', id) };
  }

  private risk(id: string): RiskSummary {
    const { title, owner, systems, acceptance, treatment, residual, level, dueBy, doneOn } = this.company.risks.get(id);
    const position = this.position(id);
    const accepted = acceptance !== null && !isOver(acceptance.until, this.now);
    const helps = treatment !== 'ACCEPT' && !isAboveLimit(this.company.method, residual);
    const state = !this.company.risks.get(id).rated ? 'NOT_RATED' : accepted ? 'ACCEPTED' : position.aboveLimit ? (helps ? 'BEING_FIXED' : 'TO_DECIDE') : 'FINE';

    return { id, title, owner: this.states.ownerIn('security', owner), ownOwner: owner, treatment, level: position.proven ? residual : level, dueBy, overdue: dueBy !== null && doneOn === null && isOver(dueBy, this.now), systemCount: systems.length, lacking: this.riskSystems(id).filter(({ lacks }) => lacks.length > 0).length, systems: systems.map((system) => ({ id: system, name: this.company.systems.get(system).name })), position, state, waiting: this.states.waitingFor('RISK', id) };
  }

  /** Systems of a risk, those without a key control first. */
  private riskSystems(id: string): readonly RiskSystem[] {
    const { systems, protections } = this.company.risks.get(id);
    const keys = protections.filter(({ key }) => key);

    return systems
      .map((system) => {
        const { name, owner: ownOwner } = this.company.systems.get(system);
        const owner = this.states.ownerOfSystem(system);
        const lacks = keys.map(({ controlId }) => ({ controlId, title: controlOf(controlId).title, status: this.statusAt(controlId, [system]) })).filter(({ status }) => status === 'BROKEN' || status === 'STALE');

        return { id: system, name, owner, ownOwner, importance: this.states.systemImportance(system).importance, lacks };
      })
      .toSorted((a, b) => b.lacks.length - a.lacks.length);
  }

  private position(id: string): RiskPosition {
    return this.states.once(`position/${id}`, () => this.positionOf(id));
  }

  private positionOf(id: string): RiskPosition {
    const { level, residual, systems, protections } = this.company.risks.get(id);
    const { levels, matrix, acceptable } = this.company.method;
    const rank = ({ likelihood, impact }: typeof level) => matrix[likelihood]?.[impact] ?? 0;
    const positions = protections.map(({ controlId, key }) => ({ controlId, key, title: controlOf(controlId).title, status: this.statusAt(controlId, systems), vouched: false }));
    const keys = positions.filter(({ key }) => key);
    const proven = keys.length > 0 && keys.every(({ status }) => status === 'PROVEN');
    const now = proven ? rank(residual) : rank(level);

    return { original: levels[rank(level)]!, expected: levels[rank(residual)]!, now: levels[now]!, rank: now, ranks: levels.length, aboveLimit: now > acceptable, proven, protections: positions };
  }

  /** A risk looks only at its own systems. */
  private statusAt(controlId: string, systems: readonly string[]) {
    const places = this.states.places(controlId);
    const own = places.filter(({ asset }) => asset.systemId !== null && systems.includes(asset.systemId));

    return places.length > 0 ? worst(own.map(({ answer }) => answer.status)) : this.states.control(controlId);
  }

  private risksOf(matches: (systems: readonly string[], controls: readonly string[]) => boolean): readonly LinkedRisk[] {
    return this.company.risks
      .all()
      .filter(({ state }) => !state.closed && matches(state.systems, state.protections.map(({ controlId }) => controlId)))
      .map(({ id, state }) => {
        const { now, aboveLimit } = this.position(id);

        return { id, title: state.title, now, aboveLimit };
      });
  }

  private readyLinks({ needs = [], helps = [] }: RequirementDefinition): readonly ExampleLink[] {
    return [...needs.map((controlId) => ({ controlId, needed: true, origin: 'XGRC' as const })), ...helps.map((controlId) => ({ controlId, needed: false, origin: 'XGRC' as const }))];
  }

  /** The ready links that nobody turned off, and those of the company. Of two for one control the stronger counts. */
  private linksOf(frameworkId: string, definition: RequirementDefinition): readonly ExampleLink[] {
    const key = `${frameworkId}/${definition.id}`;
    const ready = this.readyLinks(definition).filter(({ controlId }) => !this.company.isOff(`${key}/${controlId}`));
    const own = [...this.company.links.values()].filter((link) => link.key === key && !link.ready && link.linked).map(({ controlId, needed, origin }) => ({ controlId, needed, origin }));
    const isStronger = (link: ExampleLink) => !ready.some((item) => item.controlId === link.controlId && (item.needed || !link.needed));
    const added = own.filter(isStronger);

    return [...ready.filter(({ controlId }) => !added.some((link) => link.controlId === controlId)), ...added].toSorted((a, b) => Number(b.needed) - Number(a.needed));
  }

  private linkView({ controlId, needed, origin }: ExampleLink, decision: StoredLink | null, revision: number): RequirementLinkView {
    const { title } = controlOf(controlId);

    return { controlId, title, control: this.states.summary(controlId), needed, origin, revision: decision?.revision ?? revision, reason: decision?.reason ?? null, person: decision?.by ?? null, confirmedBy: null, at: decision ? this.time(0) : null };
  }

  linkDrafts(matches: (draft: LinkDraft) => boolean): readonly LinkDraft[] {
    return [...this.company.linkDrafts.values()].filter(({ closed }) => !closed).map(({ closed: _closed, ...draft }) => ({ ...draft, frameworkName: this.framework(draft.frameworkId).name, summary: this.framework(draft.frameworkId).sections.flatMap(({ requirements }) => requirements).find(({ id }) => id === draft.requirementId)?.summary ?? null, title: controlOf(draft.controlId).title, waiting: this.states.waitingFor('LINK', `${draft.frameworkId}/${draft.requirementId}/${draft.controlId}`) !== null })).filter(matches);
  }

  private requirement(frameworkId: string, section: Section, definition: RequirementDefinition): RequirementSummary {
    const { id, summary } = definition;
    const links = this.linksOf(frameworkId, definition);
    const needed = links.filter((link) => link.needed).map(({ controlId }) => controlId);
    const proofs = needed.map((controlId) => this.states.summary(controlId).proof);

    return {
      id,
      summary,
      section: section.title,
      status: this.states.requirement(frameworkId, id, needed),
      exclusion: this.company.scope(frameworkId).exclusions.find(({ requirementId }) => requirementId === id)?.reason ?? null,
      controls: links.map(({ controlId }) => this.state(controlId)),
      proof: (['MACHINE', 'PERSON', 'DOCUMENT'] as const).find((proof) => proofs.includes(proof)) ?? null,
      ownLinks: links.some(({ origin }) => origin !== 'XGRC') || this.readyLinks(definition).some(({ controlId }) => this.company.isOff(`${frameworkId}/${id}/${controlId}`))
    };
  }

  private state(controlId: string): ControlState {
    return { controlId, title: controlOf(controlId).title, status: this.states.control(controlId) };
  }

  private statementsFor(controlId: string) {
    return this.company.policies.all().flatMap(({ id, versions, retirement }) => {
      const [version] = versions;

      return version && !retirement ? statementsOf(version.text.body).filter(({ controls }) => controls.includes(controlId)).map((statement) => ({ policyId: id, policyTitle: version.text.title, statementId: statement.id, text: statement.text })) : [];
    });
  }

  private framework(id: string) {
    const framework = this.company.frameworks.find((item) => item.id === id);

    if (!framework) throw new Rejection(404, 'FRAMEWORK_NOT_FOUND', 'There is no such standard');

    return framework;
  }

  /** Before the company uses a framework, nothing about it is calculated. */
  private frameworkInUse(id: string) {
    if (!this.company.scope(this.framework(id).id).inUse) throw new Rejection(409, 'FRAMEWORK_NOT_IN_USE', 'The company does not use this framework');

    return this.framework(id);
  }

  private task(id: string, person: ExamplePerson | null = null): Task {
    const { completions: _completions, completion, incidentId, ...task } = this.company.task(id);
    const incident = incidentId ? { id: incidentId, name: this.company.contents.text(this.company.incidents.find(incidentId).title).text ?? incidentId } : null;

    const areaId = areaOfTask(id);
    const owner = this.states.ownerIn(areaId, task.owner);

    return { id, ...task, areaId, owner, ownOwner: task.owner, completion: completion && this.completion(completion), incident, session: TASK_TEMPLATES.find(({ topic }) => topic === id)?.session ?? null, state: this.states.taskState(id), waiting: this.states.waitingFor('TASK', id), mayComplete: this.mayComplete(id, owner, person) };
  }

  private completion({ result, proofs, restores, ...completion }: StoredCompletion): NonNullable<Task['completion']> {
    const { contents } = this.company;

    return { ...completion, restores: restores.map((item) => ({ ...item, systemName: this.company.systems.get(item.systemId).name })), result: contents.text(result), proofs: proofs.map((proof) => contents.proof(proof)) };
  }

  /** The person who looks after it, or the lead while nobody has agreed to. Only an auditor checks independently. */
  private mayComplete(id: string, owner: Task['owner'], person: ExamplePerson | null): boolean {
    if (person === null) return false;
    if (id === INDEPENDENT_CHECK) return person.roles.includes('AUDITOR') && owner?.subject === person.subject;

    return owner?.subject === person.subject || (!owner?.subject && person.roles.includes('LEAD'));
  }

  private owned(personId: string): readonly OwnershipProposal[] {
    const own = (kind: OwnershipProposal['kind'], items: readonly { readonly id: string; readonly state: { readonly name?: string; readonly title?: string; readonly owner: { readonly personId: string | null } | null } }[]) =>
      items.filter(({ state }) => state.owner?.personId === personId).map(({ id, state }) => ({ kind, id, name: state.name ?? state.title ?? id }));

    return [...own('SYSTEM', this.company.systems.all()), ...own('VENDOR', this.company.vendors.all()), ...own('RISK', this.company.risks.all())];
  }

  /** Everything that somebody wants the person to look after. */
  proposals(personId: string): readonly OwnershipProposal[] {
    const asked = (owner: Owner | null) => owner?.personId === personId && owner.subject === null;

    return [
      ...this.company.data.all().filter(({ state }) => asked(state.owner)).map(({ id, state }) => ({ kind: 'DATA' as const, id, name: state.name })),
      ...this.company.systems.all().filter(({ state }) => asked(state.owner)).map(({ id, state }) => ({ kind: 'SYSTEM' as const, id, name: state.name })),
      ...this.company.systems.all().filter(({ state }) => asked(state.operator)).map(({ id, state }) => ({ kind: 'OPERATOR' as const, id, name: state.name })),
      ...[...this.company.assets.values()].filter(({ ownOwner }) => asked(ownOwner)).map(({ id, name }) => ({ kind: 'ASSET' as const, id, name })),
      ...[...this.company.controlOwners].filter(([, { owner }]) => asked(owner)).map(([id]) => ({ kind: 'CONTROL' as const, id, name: controlOf(id).title }))
    ];
  }

  private proposal({ controlId, assetId, assetName }: Finding): FindingDetail['exception'] {
    const key = `${assetId}/${controlId}`;
    const asked = this.company.asked.get(`FINDING/${key}`);

    if (!asked) return null;

    return { id: '', revision: 0, controlId, controlTitle: controlOf(controlId).title, target: 'ASSET', targetId: assetId, targetName: assetName, kind: 'EXCEPTION', reason: asked.reason, until: asked.until, overdue: false, closed: false, recordedBy: asked.by, recordedAt: this.time(0), confirmedBy: null, waiting: this.states.waitingFor('FINDING', key) };
  }

  private time(age: number): string {
    return new Date(this.now - age).toISOString();
  }
}

/** Loss times frequency. The server calculates the real ranges. */
function yearlyOf(money: RiskMoney | null, protectedCounts: boolean): RiskDetail['yearly'] {
  if (!money) return null;

  const times = (loss: Estimate, frequency: Estimate) => {
    const likely = loss.likely * frequency.likely;

    return { low: loss.low * frequency.low, likely, high: loss.high * frequency.high, average: likely };
  };

  return { currency: money.currency, unprotected: times(money.loss, money.frequency), protected: times(money.protectedLoss, money.protectedFrequency), protectedCounts, protectionCost: money.protectionCost };
}

export const NEEDS = { APPROVAL: 'approval', AGREEMENT: 'agreement', REPORT: 'security report', DUTIES: 'customer responsibilities', FALLBACK: 'outage plan', REVIEW: 'yearly review' } as const;

export function observationId(assetId: string, checkId: string): string {
  const hex = sha256(`${assetId}/${checkId}`);

  return [hex.slice(0, 8), hex.slice(8, 12), `4${hex.slice(13, 16)}`, `8${hex.slice(17, 20)}`, hex.slice(20, 32)].join('-');
}

/** Half a year of weeks. Something that is broken now was often broken before. */
function weeksOf(status: Week['status'], now: number): readonly Week[] {
  return Array.from({ length: WEEKS }, (_, index) => {
    const from = addDays(toDay(now), -7 * (WEEKS - 1 - index));
    const early = status === 'BROKEN' && (index < 7 || index > 23);

    return { from, status: early ? 'BROKEN' : index === 14 ? 'STALE' : index === WEEKS - 1 ? status : status === 'UNKNOWN' ? 'UNKNOWN' : 'PROVEN' };
  });
}

