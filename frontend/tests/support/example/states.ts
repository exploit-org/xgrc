import type { AreaId, Change, ControlCounts, ControlSummary, DataTag, Decision, Finding, ImportanceView, Method, Owner, ProofStatus, Task, VendorNeed, Waiting } from '../../../src/model/api.gen.ts';
import { addDays, daysUntil, isOver, toDay } from '../../../src/util/calendar.ts';
import type { Company, StoredAsset } from './Company.ts';
import { CHECKS, CONTROLS, controlOf, isOfApplication } from './catalog.ts';
import { RECORD_CONTROLS, type ControlAnswer } from './data.ts';
import { locationOf, subjectOf } from './locations.ts';
import { blankNamesIn } from './PolicyBook.ts';
import { failuresOf, isWholeList } from './registerControls.ts';

type Importance = ImportanceView['importance'];
export type Place = { readonly asset: StoredAsset; readonly answer: ControlAnswer };

const WORST_FIRST: readonly ProofStatus[] = ['BROKEN', 'STALE', 'UNKNOWN', 'PROVEN'];
const DUE_SOON_DAYS = 14;
const DAY_MS = 86_400_000;
/** The worse, the later it was found. Otherwise everything in the example would be overdue. */
const FOUND_DAYS_AGO = { CRITICAL: 0, HIGH: 3, MEDIUM: 6, LOW: 12 } as const;
const DUE_FIELD = { CRITICAL: 'critical', HIGH: 'high', MEDIUM: 'medium', LOW: 'low' } as const;
const IMPORTANCE: readonly Importance[] = ['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL'];

function statusOf(failures: NonNullable<ReturnType<typeof failuresOf>> | null): ProofStatus {
  if (failures === null) return 'NOTHING_TO_CHECK';
  if (failures.length === 0) return 'PROVEN';

  return failures.every(isWholeList) ? 'UNKNOWN' : 'BROKEN';
}

/** States that follow from the records of the example. The server decides them with its own, stricter rules. */
export class States {
  readonly company: Company;
  readonly now: number;
  /** Everything stays the same while one request is answered, so nothing is calculated twice. */
  private readonly known = new Map<string, unknown>();

  constructor(company: Company, now: number) {
    this.company = company;
    this.now = now;
  }

  once<T>(key: string, calculate: () => T): T {
    if (!this.known.has(key)) this.known.set(key, calculate());

    return this.known.get(key) as T;
  }

  waitingFor(kind: string, id: string): Waiting | null {
    return this.company.waiting.get(`${kind}/${id}`) ?? null;
  }

  /** Something without an owner of its own belongs to the owner of the area. */
  ownerIn(areaId: AreaId, own: Owner | null = null): Owner | null {
    return own ?? this.company.areas.ownerOf(areaId);
  }

  /** The own owner of the asset or of its system, without the one of the area. */
  ownOwnerOf({ assetId, systemId }: Pick<Finding, 'assetId' | 'systemId'>): Owner | null {
    return this.company.asset(assetId).ownOwner ?? (systemId ? this.company.systems.get(systemId).owner : null);
  }

  ownerOfSystem(id: string): Owner | null {
    return this.ownerIn('technology', this.company.systems.get(id).owner);
  }

  answers(asset: StoredAsset): readonly (readonly [string, ControlAnswer])[] {
    return this.once(`answers/${asset.id}`, () => this.answersOf(asset));
  }

  private answersOf(asset: StoredAsset): readonly (readonly [string, ControlAnswer])[] {
    return Object.entries(asset.controls).map(([id, answer]) => [id, this.notApplicable(id, asset) ? { ...answer, status: 'NOT_APPLICABLE' as const } : answer]);
  }

  /** The decision that counts at this place: the asset, its system or the whole company. */
  decision(controlId: string, asset: StoredAsset): Decision | null {
    const all = this.once(`decisions/${controlId}`, () => this.decisions().filter((item) => !item.closed && item.controlId === controlId));

    return (
      all.find(({ target, targetId }) => target === 'ASSET' && targetId === asset.id) ??
      all.find(({ target, targetId }) => target === 'SYSTEM' && targetId === asset.systemId) ??
      all.find(({ target }) => target === 'COMPANY') ??
      null
    );
  }

  decisions(): readonly Decision[] {
    return this.once('decisions', () => this.allDecisions());
  }

  private allDecisions(): readonly Decision[] {
    return [...this.company.decisions.values()].map((decision) => ({
      ...decision,
      controlTitle: controlOf(decision.controlId).title,
      targetName: this.targetName(decision.target, decision.targetId),
      overdue: decision.until !== null && isOver(decision.until, this.now),
      waiting: this.company.waiting.get(decision.target === 'COMPANY' ? `CONTROL/${decision.controlId}` : `FINDING/${decision.targetId}/${decision.controlId}`) ?? null
    }));
  }

  control(id: string): ProofStatus {
    return this.once(`control/${id}`, () => this.controlStatus(id));
  }

  private controlStatus(id: string): ProofStatus {
    if (this.decisions().some((item) => !item.closed && item.controlId === id && item.target === 'COMPANY' && item.kind === 'NOT_APPLICABLE')) return 'NOT_APPLICABLE';
    if (id.startsWith('task.')) return this.task(id.slice('task.'.length));
    if (id.startsWith('policy.')) return this.policyTopic(id.slice('policy.'.length));
    if (id in RECORD_CONTROLS) return this.company.assets.size === 0 ? 'NOTHING_TO_CHECK' : RECORD_CONTROLS[id]!;

    const failures = this.failures(id);

    if (failures !== undefined) return statusOf(failures);

    return worst(this.places(id).filter(({ asset }) => this.isAudited(asset)).map(({ answer }) => answer.status));
  }

  /** Failures in the lists about incidents, recovery and access reviews. */
  failures(id: string): ReturnType<typeof failuresOf> {
    return this.once(`failures/${id}`, () => failuresOf(this, id));
  }

  /** Assets by their system. A null key has those without one. */
  assetsBySystem(): ReadonlyMap<string | null, readonly StoredAsset[]> {
    return this.once('assets', () => Map.groupBy(this.company.assets.values(), ({ systemId }) => systemId));
  }

  places(controlId: string): readonly Place[] {
    return this.once('places', () => this.allPlaces()).get(controlId) ?? [];
  }

  private allPlaces(): ReadonlyMap<string, readonly Place[]> {
    const places = new Map<string, Place[]>();

    for (const asset of [...this.company.assets.values()].filter(isPresent))
      for (const [id, answer] of this.answers(asset)) places.get(id)?.push({ asset, answer }) ?? places.set(id, [{ asset, answer }]);

    return places;
  }

  summary(id: string): ControlSummary {
    return this.once(`summary/${id}`, () => this.controlSummary(id));
  }

  private controlSummary(id: string): ControlSummary {
    const { title, area, owner: areaId, checks } = controlOf(id);
    const places = this.places(id);
    const count = (...statuses: readonly ProofStatus[]) => places.filter(({ answer }) => statuses.includes(answer.status)).length;
    const machine = checks.some(({ fact }) => !fact.startsWith('register.'));
    const proof = machine ? 'MACHINE' : checks.every(({ fact }) => fact === 'register.policies') ? 'DOCUMENT' : 'PERSON';
    const topic = id.startsWith('task.') ? id.slice('task.'.length) : null;
    const task = topic ? this.company.tasks.get(topic) : undefined;
    const behind = topic !== null ? 'TASK' : { MACHINE: 'MACHINE' as const, DOCUMENT: 'DOCUMENT' as const, PERSON: 'RECORDS' as const }[proof];
    const ownOwner = this.company.controlOwners.get(id)?.owner ?? null;
    const owner = this.ownerIn(areaId, ownOwner);
    const isKnown = this.control(id) === 'PROVEN' || this.control(id) === 'BROKEN';
    const lastProofAt = task ? (task.completion?.doneAt ?? null) : isKnown ? new Date(this.now - 7_200_000).toISOString() : null;

    return { id, title, area, areaId, ownOwner, unknown: this.unknownReason(id, task?.dueBy ?? null), status: this.control(id), behind, owner, doneBy: task?.owner && task.owner.personId !== owner?.personId ? task.owner : null, frameworks: this.frameworksOf(id), lastProofAt, nextProofAt: task ? `${task.dueBy}T00:00:00Z` : null, proof, reportedByApplication: isOfApplication(id), places: places.length, failing: count('BROKEN'), notSeen: count('UNKNOWN', 'STALE') };
  }

  /** Why nobody knows whether the control works. */
  private unknownReason(id: string, dueBy: string | null): ControlSummary['unknown'] {
    if (this.control(id) !== 'UNKNOWN' && this.control(id) !== 'STALE') return null;
    if (id.startsWith('task.')) return dueBy ? { reason: 'DATE_SET', dueBy, target: { kind: 'TASK', id: id.slice('task.'.length) } } : { reason: 'NO_DATE', dueBy: null, target: { kind: 'CONTROL', id } };
    if (id.startsWith('policy.')) return this.unknownPolicy(id.slice('policy.'.length));

    const isRead = controlOf(id).checks.some(({ fact }) => !fact.startsWith('register.'));

    return { reason: isRead ? 'NO_SOURCE' : 'NOTHING_RECORDED', dueBy: null, target: { kind: isRead ? 'SOURCE' : 'CONTROL', id: isRead ? '' : id } };
  }

  private unknownPolicy(topic: string): ControlSummary['unknown'] {
    const policy = this.company.policies.all().find(({ retirement, draft, versions }) => !retirement && (draft ?? versions[0])?.text.topics.includes(topic));

    if (!policy) return { reason: 'NO_POLICY', dueBy: null, target: { kind: 'POLICY', id: '' } };
    if (policy.draft && blankNamesIn(policy.draft.text).length > 0) return { reason: 'POLICY_BLANKS', dueBy: null, target: { kind: 'POLICY_BLANKS', id: '' } };

    return { reason: 'POLICY_WAITING', dueBy: null, target: { kind: 'POLICY', id: policy.id } };
  }

  /** Frameworks in use that need a control. */
  private frameworksOf(controlId: string): readonly string[] {
    return this.once('frameworks', () => this.needed()).get(controlId) ?? [];
  }

  private needed(): ReadonlyMap<string, readonly string[]> {
    const needed = new Map<string, readonly string[]>();

    for (const { id, sections } of this.company.frameworks.filter((framework) => this.company.scope(framework.id).inUse))
      for (const { needs = [], helps = [] } of sections.flatMap(({ requirements }) => requirements))
        for (const control of [...needs, ...helps]) needed.set(control, [...new Set([...(needed.get(control) ?? []), id])]);

    return needed;
  }

  controls(): readonly ControlSummary[] {
    // Without its source, nobody would have given the file of the application to the server.
    return CONTROLS.filter(({ id }) => this.company.hasApplication || !isOfApplication(id)).map(({ id }) => this.summary(id));
  }

  /** The most important ones first. */
  findings(): readonly Finding[] {
    return this.once('findings', () => this.allFindings().toSorted((a, b) => IMPORTANCE.indexOf(b.importance) - IMPORTANCE.indexOf(a.importance)));
  }

  private allFindings(): readonly Finding[] {
    return [...this.company.assets.values()].filter(isPresent).flatMap((asset) => {
      const system = asset.systemId ? this.company.systems.get(asset.systemId) : null;

      return this.answers(asset).flatMap(([controlId, answer]) => {
        if (answer.status !== 'BROKEN') return [];

        const check = CHECKS.find((item) => item.controlId === controlId && (answer.check === undefined || item.id === answer.check))!;
        const id = `${asset.id}.${check.id}`;

        return [
          {
            id,
            controlId,
            checkId: check.id,
            action: check.action,
            why: check.why,
            assetId: asset.id,
            assetName: asset.name,
            subject: subjectOf(asset, answer.failed),
            location: locationOf(asset),
            systemId: asset.systemId,
            systemName: system?.name ?? null,
            owner: this.ownerIn(check.areaId, asset.ownOwner ?? system?.owner),
            importance: asset.systemId ? this.systemImportance(asset.systemId).importance : 'NOT_RATED',
            state: this.findingState(id, controlId, asset),
            since: new Date(this.now - DAY_MS * FOUND_DAYS_AGO[check.severity]).toISOString(),
            severity: check.severity,
            dueBy: this.dueOf(check.severity, controlId, asset),
            areaId: check.areaId,
            ticketUrl: controlId === 'operations.backups' ? 'https://github.com/tinybarge/shop-api/issues/231' : null
          } satisfies Finding
        ];
      });
    });
  }

  /** From the day when it was found. An exception has its own end. */
  private dueOf(severity: Finding['severity'], controlId: string, asset: StoredAsset): string {
    const decision = this.decision(controlId, asset);
    const days = this.company.method.dueDays[DUE_FIELD[severity]];

    return decision?.kind === 'EXCEPTION' && decision.until ? decision.until : addDays(toDay(this.now), days - FOUND_DAYS_AGO[severity]);
  }

  /** The kinds of data with the class that each has now. */
  dataTags(ids: readonly string[]): readonly DataTag[] {
    const { classes } = this.company.method;
    const position = ({ dataClass }: DataTag) => classes.findIndex(({ id }) => id === dataClass);

    return ids
      .filter((id) => this.company.data.has(id))
      .map((id) => {
        const { name, dataClass } = this.company.data.get(id);

        return { id, name, dataClass, className: classes.find((item) => item.id === dataClass)?.name ?? '' };
      })
      .toSorted((a, b) => position(b) - position(a));
  }

  private kindsOf(ids: readonly string[]) {
    return this.dataTags(ids).map(({ id, name, dataClass }) => ({ name, personal: this.company.data.get(id).personal, importance: this.company.method.classes.find((item) => item.id === dataClass)?.importance ?? ('BASIC' as const) }));
  }

  systemImportance(id: string): ImportanceView {
    return this.once(`system/${id}`, () => this.importanceOfSystem(id));
  }

  private importanceOfSystem(id: string): ImportanceView {
    const { data, impact, override } = this.company.systems.get(id);
    const kinds = this.kindsOf(data);
    const heaviest = highest(kinds.map(({ importance }) => importance));
    const { criticalUpTo, importantUpTo } = this.company.method.downtime;
    const down: Importance = !impact ? 'NOT_RATED' : impact.mtdMinutes <= criticalUpTo ? 'CRITICAL' : impact.mtdMinutes <= importantUpTo ? 'IMPORTANT' : 'BASIC';
    const suggested = impact === null && heaviest !== 'CRITICAL' ? 'NOT_RATED' : highest([heaviest, down]);
    const byData = suggested === heaviest;
    const outdated = isOutdated(override, suggested);
    const cause = override && !outdated ? 'OVERRIDE' : suggested === 'NOT_RATED' ? 'OPEN' : byData ? 'DATA' : 'DOWNTIME';
    const subject = cause === 'DATA' ? (kinds.find(({ importance }) => importance === heaviest)?.name ?? null) : null;

    return { importance: override && !outdated ? override.importance : suggested, suggested, cause, subject, override, outdated, ...whoChanged(this.company.systems.history(id)) };
  }

  vendorImportance(id: string): ImportanceView {
    const { data, stops, canChange, override } = this.company.vendors.get(id);
    const kinds = this.kindsOf(data);
    const heaviest = highest(kinds.map(({ importance }) => importance));
    const stopped = stops.find((system) => this.company.systems.has(system));
    const suggested = highest([heaviest, ...(canChange ? ['IMPORTANT' as const] : []), ...(stopped ? [this.systemImportance(stopped).importance] : []), 'BASIC']);
    const outdated = isOutdated(override, suggested);
    const cause = override && !outdated ? 'OVERRIDE' : suggested === heaviest ? 'DATA' : stopped ? 'STOPS' : canChange ? 'CHANGES' : 'NOTHING';
    const subject = cause === 'DATA' ? (kinds.find(({ importance }) => importance === heaviest)?.name ?? null) : cause === 'STOPS' ? this.company.systems.get(stopped!).name : null;

    return { importance: override && !outdated ? override.importance : suggested, suggested, cause, subject, override, outdated, ...whoChanged(this.company.vendors.history(id)) };
  }

  needs(id: string): readonly VendorNeed[] {
    const { data, agreement, assurances, fallback, review, approvedBy, stops } = this.company.vendors.get(id);
    const personal = this.kindsOf(data).some(({ personal }) => personal);
    const critical = this.vendorImportance(id).importance === 'CRITICAL';
    const [report] = assurances;
    const duties = report?.reading?.duties ?? [];
    const need = (kind: VendorNeed['kind'], wanted: boolean, done: boolean, detail: string | null = null): VendorNeed => ({ kind, status: wanted ? (done ? 'PROVEN' : 'BROKEN') : 'NOT_APPLICABLE', detail });

    return [
      need('APPROVAL', true, approvedBy !== null, approvedBy?.name),
      need('AGREEMENT', personal, agreement !== null, personal ? (agreement?.signedOn ?? null) : null),
      need('REPORT', critical, report !== undefined, report?.coversUntil ?? null),
      need('DUTIES', duties.length > 0, duties.every(({ controlId, taskId, notForUs }) => controlId !== null || taskId !== null || notForUs !== null)),
      need('FALLBACK', critical && stops.length > 0, fallback !== null, fallback),
      need('REVIEW', critical, review !== null, review?.nextBy ?? null)
    ];
  }

  requirement(frameworkId: string, id: string, needs: readonly string[]): ProofStatus {
    if (this.company.scope(frameworkId).exclusions.some(({ requirementId }) => requirementId === id)) return 'NOT_APPLICABLE';

    return needs.length === 0 ? 'UNKNOWN' : worst(needs.map((control) => this.control(control)));
  }

  taskState(topic: string): Task['state'] {
    const { closed, dueBy, completion, intervalMonths } = this.company.task(topic);
    const left = daysUntil(dueBy, this.now);

    if (closed) return 'CLOSED';
    if (intervalMonths === null && completion) return completion.checkOn !== null && completion.checked === null && !isAfter(completion.checkOn, this.now) ? 'TO_CHECK' : 'DONE';
    if (left < 0) return 'OVERDUE';
    if (left <= DUE_SOON_DAYS) return 'DUE_SOON';

    return completion ? 'DONE' : 'PLANNED';
  }

  method(): Method {
    const has = (book: 'systems' | 'vendors', dataClass: string) =>
      this.company[book].all().filter(({ state }: { readonly state: { readonly data: readonly string[]; readonly closed?: boolean } }) => !state.closed && this.dataTags(state.data).some((tag) => tag.dataClass === dataClass)).length;
    const classes = this.company.method.classes.map((item) => ({ ...item, kinds: this.company.data.all().filter(({ state }) => !state.closed && state.dataClass === item.id).length, systems: has('systems', item.id), vendors: has('vendors', item.id) }));

    return { ...this.company.method, classes, waiting: this.waitingFor('METHOD', ''), risksToRateAgain: this.company.risks.all().filter(({ state }) => state.method !== this.company.method.revision).length };
  }

  counts(statuses: readonly ProofStatus[]): ControlCounts {
    const count = (...wanted: readonly ProofStatus[]) => statuses.filter((status) => wanted.includes(status)).length;

    return { works: count('PROVEN'), fails: count('BROKEN'), stale: count('STALE'), unknown: count('UNKNOWN'), nothing: count('NOTHING_TO_CHECK', 'NOT_APPLICABLE') };
  }

  private isAudited({ systemId }: StoredAsset): boolean {
    return systemId !== null && this.company.systems.get(systemId).audited;
  }

  private notApplicable(controlId: string, asset: StoredAsset): boolean {
    return this.decision(controlId, asset)?.kind === 'NOT_APPLICABLE';
  }

  private findingState(id: string, controlId: string, asset: StoredAsset): Finding['state'] {
    if (this.company.checking.has(id)) return 'CHECKING';
    if (this.decision(controlId, asset)?.kind === 'EXCEPTION') return 'EXCEPTION';

    return this.waitingFor('FINDING', `${asset.id}/${controlId}`) ? 'PROPOSED' : 'OPEN';
  }

  private task(topic: string): ProofStatus {
    if (!this.company.tasks.has(topic)) return 'UNKNOWN';
    if (this.taskState(topic) === 'OVERDUE') return 'BROKEN';

    return this.company.task(topic).completion ? 'PROVEN' : 'UNKNOWN';
  }

  private policyTopic(topic: string): ProofStatus {
    const policy = this.company.policies.all().find(({ versions, retirement }) => !retirement && versions[0]?.text.topics.includes(topic));
    const version = policy?.versions[0];

    if (!version) return 'UNKNOWN';
    if (version.text.body.format !== 'RULES' && version.text.answers.length === 0) return 'UNKNOWN';

    return isOver(version.reviewBy, this.now) ? 'BROKEN' : 'PROVEN';
  }

  private targetName(target: Decision['target'], id: string): string {
    if (target === 'ASSET') return this.company.assets.get(id)?.name ?? id;

    return target === 'SYSTEM' ? this.company.systems.get(id).name : '';
  }
}

/** Whether the day is still to come. */
function isAfter(day: string, now: number): boolean {
  return daysUntil(day, now) > 0;
}

export function isPresent({ state, retired }: StoredAsset): boolean {
  return state !== 'GONE' && !retired;
}

/** Nothing to check is never a success, so it stays only when there is nothing else. */
export function worst(statuses: readonly ProofStatus[]): ProofStatus {
  return WORST_FIRST.find((status) => statuses.includes(status)) ?? 'NOTHING_TO_CHECK';
}

/** A lower importance holds while the answers do not give more than at the time of the decision. */
function isOutdated(override: ImportanceView['override'], suggested: Importance): boolean {
  const rank = (importance: Importance) => IMPORTANCE.indexOf(importance);

  return override !== null && rank(override.importance) < rank(override.calculated) && rank(suggested) > rank(override.calculated);
}

function whoChanged(history: readonly Change[]): Pick<ImportanceView, 'changedBy' | 'changedAt'> {
  const step = history.find(({ changes }) => changes.some(({ field }) => field === 'importance'));

  return { changedBy: step?.by ?? null, changedAt: step?.at ?? null };
}

function highest(levels: readonly Importance[]): Importance {
  return IMPORTANCE[Math.max(0, ...levels.map((item) => IMPORTANCE.indexOf(item)))]!;
}
