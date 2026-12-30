import type { FieldChange, ImportanceView, ProposalItem, RiskState, Source, SystemState, VendorState } from '../../../src/model/api.gen.ts';
import type { Company, DataState, StoredAsset, StoredPerson, StoredTask } from './Company.ts';
import type { StoredArea } from './AreaBook.ts';
import { AREAS, controlOf } from './catalog.ts';
import { incidentDifferences, incidentsOf, type IncidentPicture } from './incidentDifferences.ts';
import { States } from './states.ts';

type Reason = ProposalItem['reasons'][number];
type Rated<T> = { readonly state: T; readonly importance: ImportanceView };
type Fields = Readonly<Record<string, string | null>>;

/** Everything that a second person can be needed for, at one moment. */
export type Picture = {
  readonly systems: ReadonlyMap<string, Rated<SystemState>>;
  readonly vendors: ReadonlyMap<string, Rated<VendorState>>;
  readonly risks: ReadonlyMap<string, { readonly state: RiskState; readonly rank: number }>;
  readonly tasks: ReadonlyMap<string, StoredTask>;
  readonly assets: ReadonlyMap<string, StoredAsset>;
  readonly decisions: Company['decisions'];
  readonly links: Company['links'];
  readonly scopes: Company['scopes'];
  readonly policies: ReadonlyMap<string, { readonly title: string; readonly version: number; readonly reviewBy: string; readonly retired: string | null }>;
  readonly sources: ReadonlyMap<string, Source>;
  readonly method: Company['method'];
  readonly data: ReadonlyMap<string, DataState>;
  readonly controlOwners: Company['controlOwners'];
  readonly areas: ReadonlyMap<string, StoredArea>;
  readonly frameworks: Company['frameworks'];
  /** What holds before anybody has said something about a framework. */
  startScope(id: string): ReturnType<Company['scope']>;
  readonly people: ReadonlyMap<string, PersonPicture>;
  readonly accounts: Company['book']['accounts'];
  readonly incidents: IncidentPicture;
};
type PersonPicture = StoredPerson & { readonly accounts: readonly string[]; readonly stays: string | null };

/** One difference, and what it is about. The keys find it again on the page of the thing. */
export type Difference = { readonly item: ProposalItem; readonly keys: readonly string[] };

const ORDER: readonly ImportanceView['importance'][] = ['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL'];
const rankOf = (importance: ImportanceView['importance']) => ORDER.indexOf(importance);

export function pictureOf(company: Company, sources: readonly Source[], now: number): Picture {
  const states = new States(company, now);
  const { matrix } = company.method;

  return {
    systems: new Map(company.systems.all().map(({ id, state }) => [id, { state, importance: states.systemImportance(id) }])),
    vendors: new Map(company.vendors.all().map(({ id, state }) => [id, { state, importance: states.vendorImportance(id) }])),
    risks: new Map(company.risks.all().map(({ id, state }) => [id, { state, rank: matrix[state.level.likelihood]?.[state.level.impact] ?? 0 }])),
    tasks: new Map(company.tasks),
    assets: new Map(company.assets),
    decisions: new Map(company.decisions),
    links: new Map(company.links),
    scopes: new Map(company.scopes),
    policies: new Map(company.policies.all().flatMap(({ id, versions: [version], retirement }) => (version ? [[id, { title: version.text.title, version: version.version, reviewBy: version.reviewBy, retired: retirement?.reason ?? null }] as const] : []))),
    sources: new Map(sources.map((source) => [source.id, source])),
    method: company.method,
    data: new Map(company.data.all().map(({ id, state }) => [id, state])),
    controlOwners: new Map(company.controlOwners),
    areas: new Map(AREAS.map(({ id }) => [id, company.areas.get(id)])),
    frameworks: company.frameworks,
    startScope: (id) => ({ revision: 0, sections: [], exclusions: [], periodFrom: null, periodTo: null, inUse: company.frameworks.find((item) => item.id === id)?.startsInUse ?? false }),
    people: new Map([...company.people].map(([id, person]) => [id, { ...person, accounts: company.book.accountsOf(id).map(({ id: account }) => account), stays: company.book.explained.get(id)?.join() ?? null }])),
    accounts: new Map(company.book.accounts),
    incidents: incidentsOf(company, states)
  };
}

/** What is different now, with the reasons why one person is not enough. It follows SecondPersonRules of the register. */
export function differencesBetween(before: Picture, after: Picture, author: string, answeredBy: ReadonlyMap<string, string>): readonly Difference[] {
  return [
    ...changed(before.systems, after.systems, ({ state }) => state).map(([id, old, { state, importance }]) => ofSystem({ id, old, state, importance, before, after, author, answeredBy })),
    ...changed(before.vendors, after.vendors, ({ state }) => state).map(([id, old, { state, importance }]) => ofVendor(id, old, state, importance, after)),
    // What a source has just found is no change of a person.
    ...changed(before.assets, after.assets, (asset) => asset.retired).flatMap(([id, old, asset]) => (old ? [ofAsset(id, old, asset)] : [])),
    ...changed(before.decisions, after.decisions, (decision) => decision).map(([, old, decision]) => ofDecision(old, decision, after)),
    ...changed(before.risks, after.risks, ({ state }) => state).map(([id, old, { state, rank }]) => ofRisk(id, old, state, rank, after.method)),
    ...changed(before.tasks, after.tasks, (task) => task).map(([id, old, task]) => ofTask(id, old, task)),
    ...[...after.links.keys()].filter((key) => before.links.get(key) !== after.links.get(key)).map((key) => ofLinks(key, before, after)),
    ...changed(before.scopes, after.scopes, (scope) => scope).map(([id, old, scope]) => ofScope(id, before.scopes.has(id) ? old : after.startScope(id), scope, after)),
    ...changed(before.policies, after.policies, ({ version, reviewBy, retired }) => [version, reviewBy, retired].join()).flatMap(([id, old, policy]) => (old?.version === policy.version ? [ofPolicy(id, old, policy)] : [])),
    ...changed(before.sources, after.sources, ({ state }) => state).flatMap(([id, old, source]) => (old ? [ofSource(id, source)] : [])),
    ...[...before.people].flatMap(([id, old]) => ofPerson(id, old, after)),
    ...changed(before.accounts, after.accounts, ({ purpose, responsibleId }) => [purpose, responsibleId].join()).flatMap(([id, old, account]) => (old ? [ofAccount(id, old, account, after)] : [])),
    ...changed(before.data, after.data, (kind) => kind).map(([id, old, kind]) => ofData(id, old, kind, before, after)),
    ...changed(before.controlOwners, after.controlOwners, (item) => item).map(([id, old, { owner }]) => ofControlOwner(id, old?.owner?.name ?? null, owner?.name ?? null)),
    ...changed(before.areas, after.areas, ({ owner }) => owner?.personId).map(([id, old, area]) => ofArea(id, old, area)),
    ...incidentDifferences(before.incidents, after.incidents),
    ...(before.method === after.method ? [] : [ofMethod(before.method, after.method)])
  ];
}

function changed<T>(before: ReadonlyMap<string, T>, after: ReadonlyMap<string, T>, content: (value: T) => unknown): readonly (readonly [string, T | undefined, T])[] {
  return [...after].filter(([id, value]) => !before.has(id) || content(before.get(id)!) !== content(value)).map(([id, value]) => [id, before.get(id), value] as const);
}

function compare(before: Fields | null, after: Fields): readonly FieldChange[] {
  return Object.entries(after)
    .filter(([field, value]) => (before?.[field] ?? null) !== value)
    .map(([field, to]) => ({ field, from: before?.[field] ?? null, to }));
}

const reasonsOf = (...reasons: readonly (readonly [boolean, Reason])[]) => reasons.filter(([holds]) => holds).map(([, reason]) => reason);
/** An old text says nothing about a new change. */
const newText = (text: string | null | undefined, before: string | null | undefined) => (text && text !== before ? text : null);
const listOf = (names: readonly string[]) => (names.length > 0 ? names.join(', ') : null);
const nameOfLevel = (importance: ImportanceView['importance'], { importanceNames }: Company['method']) => (importance === 'NOT_RATED' ? null : importanceNames[rankOf(importance) - 1]!);

/** A person made something less important than its answers say, or less important than it was. */
function isLowered(old: Rated<{ readonly override: unknown }> | undefined, now: Rated<{ readonly override: unknown }>): boolean {
  if (old && rankOf(now.importance.importance) < rankOf(old.importance.importance)) return true;

  const suppressed = now.state.override !== null && rankOf(now.importance.importance) < rankOf(now.importance.suggested);

  return suppressed && old?.state.override !== now.state.override;
}

/** More time to come back, or more data that may be lost. */
function isTargetLower(old: SystemState['impact'], now: SystemState['impact']): boolean {
  if (!old || !now) return false;

  return now.rtoMinutes > old.rtoMinutes || (now.rebuildable && !old.rebuildable) || (!now.rebuildable && !old.rebuildable && (now.rpoMinutes ?? 0) > (old.rpoMinutes ?? 0));
}

type SystemInput = {
  readonly id: string;
  readonly old: Rated<SystemState> | undefined;
  readonly state: SystemState;
  readonly importance: ImportanceView;
  readonly before: Picture;
  readonly after: Picture;
  readonly author: string;
  readonly answeredBy: ReadonlyMap<string, string>;
};

function wordsOf({ state: { name, purpose, owner, data, impact, audited, closed }, importance: rated }: Rated<SystemState>, picture: Picture): Fields {
  return {
    name,
    purpose,
    owner: owner?.name ?? null,
    data: listOf(data.map((id) => picture.data.get(id)?.name ?? id)),
    mtdMinutes: impact ? String(impact.mtdMinutes) : null,
    rtoMinutes: impact ? String(impact.rtoMinutes) : null,
    rpoMinutes: impact?.rpoMinutes != null ? String(impact.rpoMinutes) : null,
    rebuildable: impact?.rebuildable ? 'true' : null,
    importance: nameOfLevel(rated.importance, picture.method),
    audited: String(audited),
    closed: closed ? 'true' : null
  };
}

/** Whoever answered the questions about a system and now owns it through the area. Nothing changes, but somebody else has to look. */
export function unseenAnswers(picture: Picture, subject: string | null, answeredBy: ReadonlyMap<string, string>): readonly Difference[] {
  return [...picture.systems]
    .filter(([id, { state }]) => state.owner === null && !state.closed && subject !== null && answeredBy.get(id) === subject)
    .map(([id, system]) => ({ keys: [`SYSTEM/${id}`], item: { kind: 'SYSTEM', target: { kind: 'SYSTEM', id }, name: system.state.name, reasons: ['OWN_ANSWERS'], why: null, changes: compare(null, wordsOf(system, picture)) } }));
}

function ofSystem({ id, old, state, importance, before, after, author, answeredBy }: SystemInput): Difference {
  const moved = [...after.assets.values()].filter((asset) => asset.systemId === id && before.assets.get(asset.id)?.systemId !== id);
  const isLess = ({ id: asset }: StoredAsset) => {
    const last = before.systems.get(before.assets.get(asset)?.systemId ?? '');

    return !state.audited || (last !== undefined && rankOf(importance.importance) < rankOf(last.importance.importance));
  };
  const subject = state.owner?.subject ?? null;
  const isOwn = subject !== null && subject === (answeredBy.get(id) ?? author) && old?.state.owner?.subject !== subject;
  const reasons = reasonsOf(
    [isLowered(old, { state, importance }), 'IMPORTANCE_LOWERED'],
    [!state.audited && old?.state.audited !== false, 'LEFT_OUT_OF_AUDIT'],
    [state.closed && !old?.state.closed, 'SYSTEM_CLOSED'],
    [isTargetLower(old?.state.impact ?? null, state.impact), 'TARGET_LOWERED'],
    [isOwn, 'OWN_ANSWERS'],
    [moved.some(isLess), 'ASSET_LESS_STRICT']
  );
  const why = newText(state.override?.reason, old?.state.override?.reason) ?? newText(state.notAuditedReason, old?.state.notAuditedReason);
  const assets = moved.length > 0 ? [{ field: 'assets', from: null, to: listOf(moved.map(({ name }) => name)) }] : [];

  return { keys: [`SYSTEM/${id}`], item: { kind: 'SYSTEM', target: old ? { kind: 'SYSTEM', id } : null, name: state.name, reasons, why, changes: [...compare(old ? wordsOf(old, after) : null, wordsOf({ state, importance }, after)), ...assets] } };
}

function ofVendor(id: string, old: Rated<VendorState> | undefined, state: VendorState, importance: ImportanceView, { method }: Picture): Difference {
  const words = ({ state: { name, purpose, owner, canChange, exit }, importance: rated }: Rated<VendorState>): Fields => ({ exit: exit?.endedOn ?? null, name, purpose, owner: owner?.name ?? null, canChange: String(canChange), importance: nameOfLevel(rated.importance, method) });

  return { keys: [`VENDOR/${id}`], item: { kind: 'VENDOR', target: old ? { kind: 'VENDOR', id } : null, name: state.name, reasons: reasonsOf([isLowered(old, { state, importance }), 'IMPORTANCE_LOWERED'], [state.exit !== null && !old?.state.exit, 'VENDOR_ENDED']), why: state.exit && !old?.state.exit ? state.exit.notes : newText(state.override?.reason, old?.state.override?.reason), changes: compare(old ? words(old) : null, words({ state, importance })) } };
}

function ofAsset(id: string, old: StoredAsset, { name, note, retired: now }: StoredAsset): Difference {
  const retired = now && !old.retired;

  return { keys: [`ASSET/${id}`], item: { kind: 'ASSET', target: { kind: 'ASSET', id }, name, reasons: reasonsOf([retired, 'ASSET_RETIRED']), why: newText(note, old.note), changes: [{ field: 'retired', from: String(!retired), to: String(retired) }] } };
}

type StoredDecision = Company['decisions'] extends ReadonlyMap<string, infer D> ? D : never;

function ofDecision(old: StoredDecision | undefined, decision: StoredDecision, { assets, systems }: Picture): Difference {
  const { controlId, target, targetId, kind, reason, until, closed } = decision;
  const { title } = controlOf(controlId);
  const about = { ASSET: assets.get(targetId)?.name, SYSTEM: systems.get(targetId)?.state.name, COMPANY: undefined }[target];
  const isShorter = old !== undefined && old.kind === kind && old.reason === reason && old.until !== null && until !== null && until <= old.until;

  return {
    keys: target === 'COMPANY' ? [`CONTROL/${controlId}`] : [`FINDING/${targetId}/${controlId}`, `${target}/${targetId}`],
    item: { kind: 'CONTROL_DECISION', target: target === 'COMPANY' ? { kind: 'CONTROL', id: controlId } : { kind: target, id: targetId }, name: about ? `${title}: ${about}` : title, reasons: reasonsOf([!closed && !isShorter, 'CONTROL_DECIDED']), why: newText(reason, old?.reason), changes: compare(old ? { kind: old.kind, until: old.until } : null, { kind, until }) }
  };
}

function ofRisk(id: string, old: { readonly state: RiskState; readonly rank: number } | undefined, state: RiskState, rank: number, { levels, likelihoods, impacts, matrix, acceptable }: Company['method']): Difference {
  const nameOf = ({ likelihood, impact }: RiskState['level']) => `${levels[matrix[likelihood]?.[impact] ?? 0]!}: ${likelihoods[likelihood]!.toLowerCase()}, ${impacts[impact]!.toLowerCase()}`;
  const words = ({ title, level, residual, treatment, closed, dueBy, doneOn, transfer, avoidance }: RiskState): Fields => ({ title, level: nameOf(level), residual: nameOf(residual), treatment, dueBy, doneOn, transfer: transfer?.name ?? null, avoidance, closed: closed ? 'true' : null });
  const wasHigh = old !== undefined && old.rank > acceptable;

  return { keys: [`RISK/${id}`], item: { kind: 'RISK', target: { kind: 'RISK', id }, name: state.title, reasons: reasonsOf([wasHigh && rank < old.rank, 'RISK_LOWERED'], [wasHigh && state.closed, 'RISK_CLOSED'], [wasHigh && isPostponed(old.state, state), 'RISK_POSTPONED'], [wasHigh && old.state.doneOn === null && state.doneOn !== null, 'RISK_TREATED']), why: newText(state.reason, old?.state.reason), changes: compare(old ? words(old.state) : null, words(state)) } };
}

/** A later day, or none any more. Accepting a risk has its own rule. */
function isPostponed(old: RiskState, { dueBy, treatment }: RiskState): boolean {
  if (old.dueBy === null || treatment === 'ACCEPT') return false;

  return dueBy === null || dueBy > old.dueBy;
}

function ofTask(id: string, old: StoredTask | undefined, task: StoredTask): Difference {
  const words = ({ title, owner, intervalMonths, dueBy, closed }: StoredTask): Fields => ({ title, owner: owner?.name ?? null, intervalMonths: intervalMonths === null ? null : String(intervalMonths), dueBy, closed: closed ? 'true' : null });
  const isDone = old?.completion !== task.completion;
  const reasons = reasonsOf([old !== undefined && (task.intervalMonths ?? 0) > (old.intervalMonths ?? 0), 'TASK_LESS_OFTEN'], [old !== undefined && !isDone && task.dueBy > old.dueBy, 'TASK_POSTPONED'], [task.closed && !old?.closed, 'TASK_STOPPED']);

  return { keys: [`TASK/${id}`], item: { kind: 'TASK', target: { kind: 'TASK', id }, name: task.title, reasons, why: null, changes: compare(old ? words(old) : null, words(task)) } };
}

/** One person may do what only helps. */
function ofLinks(id: string, before: Picture, after: Picture): Difference {
  const old = before.links.get(id);
  const { key, controlId, needed, linked, ready, reason, origin } = after.links.get(id)!;
  const stateOf = (link: { readonly needed: boolean; readonly linked: boolean }) => (!link.linked ? 'off' : link.needed ? 'required' : 'supporting');
  const { title } = controlOf(controlId);
  const reasons = reasonsOf([needed || old?.needed === true, 'LINK_CHANGED']);

  return { keys: [`REQUIREMENT/${key}`, `LINK/${key}/${controlId}`], item: { kind: 'LINK', target: { kind: 'REQUIREMENT', id: key }, name: `${key.split('/')[1]}: ${title}`, reasons, why: newText(reason, old?.reason), changes: [{ field: 'link', from: old || ready ? stateOf(old ?? { needed, linked: true }) : null, to: stateOf({ needed, linked }) }, ...(origin === 'AI' && old?.origin !== 'AI' ? [{ field: 'origin', from: null, to: 'AI' }] : [])] } };
}

function ofScope(id: string, old: Company['scopes'] extends ReadonlyMap<string, infer S> ? S | undefined : never, scope: NonNullable<typeof old>, { frameworks }: Picture): Difference {
  const { name, sections: all } = frameworks.find((framework) => framework.id === id)!;
  const words = ({ sections, exclusions, periodFrom, periodTo, inUse }: typeof scope): Fields => ({
    sections: listOf(all.filter((section) => sections.includes(section.id)).map(({ title }) => title)),
    exclusions: listOf(exclusions.map(({ requirementId }) => requirementId)),
    periodFrom,
    periodTo,
    inUse: String(inUse)
  });
  const known = old?.exclusions.map(({ reason }) => reason) ?? [];
  const why = [...new Set(scope.exclusions.map(({ reason }) => reason))].filter((reason) => !known.includes(reason));

  return { keys: [`SCOPE/${id}`], item: { kind: 'SCOPE', target: { kind: 'SCOPE', id }, name, reasons: scopeReasons(old, scope), why: why.join('\n') || null, changes: compare(old ? words(old) : null, words(scope)) } };
}

/** Starting is enough for one person, as long as nothing else changes. */
function scopeReasons(old: ReturnType<Company['scope']> | undefined, scope: ReturnType<Company['scope']>): readonly Reason[] {
  if (old?.inUse && !scope.inUse) return ['FRAMEWORK_STOPPED'];

  const content = ({ sections, exclusions, periodFrom, periodTo }: typeof scope) => JSON.stringify([sections, exclusions, periodFrom, periodTo]);

  return old && content(old) === content(scope) ? [] : ['SCOPE_CHANGED'];
}

/** A lower class, no longer personal, or gone: each of them asks less of systems and vendors. */
function ofData(id: string, old: DataState | undefined, kind: DataState, before: Picture, after: Picture): Difference {
  const { method } = after;
  const position = ({ dataClass }: DataState) => method.classes.findIndex((item) => item.id === dataClass);
  const nameOf = ({ dataClass }: DataState) => method.classes.find((item) => item.id === dataClass)?.name ?? dataClass;
  const words = (state: DataState): Fields => ({ name: state.name, description: state.description, dataClass: nameOf(state), personal: String(state.personal), owner: state.owner?.name ?? null, closed: state.closed ? 'true' : null });
  const isWeaker = kind.closed && !old?.closed && replacesWithLess(id, before, after);
  const reasons = reasonsOf([old !== undefined && position(kind) < position(old), 'DATA_CLASS_LOWERED'], [old !== undefined && old.personal && !kind.personal, 'DATA_NOT_PERSONAL'], [isWeaker, 'DATA_CLOSED']);

  return { keys: [`DATA/${id}`], item: { kind: 'DATA', target: old ? { kind: 'DATA', id } : null, name: kind.name, reasons, why: null, changes: compare(old ? words(old) : null, words(kind)) } };
}

/** Whether something that had the closed data has only less sensitive data in its place. */
function replacesWithLess(id: string, before: Picture, after: Picture): boolean {
  const rank = (dataId: string, { data, method }: Picture) => method.classes.findIndex((item) => item.id === data.get(dataId)?.dataClass);

  return (['systems', 'vendors'] as const).some((book) =>
    [...(before[book] as ReadonlyMap<string, { readonly state: { readonly data: readonly string[] } }>)].some(([key, { state }]) => {
      const next = (after[book] as ReadonlyMap<string, { readonly state: { readonly data: readonly string[] } }>).get(key)?.state.data ?? [];

      return state.data.includes(id) && next.every((dataId) => state.data.includes(dataId) || rank(dataId, after) < rank(id, before)) && next.some((dataId) => rank(dataId, after) < rank(id, before));
    })
  );
}

function ofControlOwner(id: string, from: string | null, to: string | null): Difference {
  return { keys: [`CONTROL/${id}`], item: { kind: 'CONTROL_OWNER', target: { kind: 'CONTROL', id }, name: controlOf(id).title, reasons: [], why: null, changes: [{ field: 'owner', from, to }] } };
}

type StoredPolicy = Picture['policies'] extends ReadonlyMap<string, infer P> ? P : never;

function ofPolicy(id: string, old: StoredPolicy, { title, reviewBy, retired }: StoredPolicy): Difference {
  const target = { kind: 'POLICY', id } as const;

  if (retired !== null) return { keys: [`POLICY/${id}`], item: { kind: 'POLICY_RETIREMENT', target, name: title, reasons: ['POLICY_RETIRED'], why: retired, changes: [] } };

  return { keys: [`POLICY/${id}`], item: { kind: 'POLICY_REVIEW', target, name: title, reasons: ['POLICY_EXTENDED'], why: null, changes: [{ field: 'reviewBy', from: old.reviewBy, to: reviewBy }] } };
}

/** An entry that went into another one is gone, and its accounts with it. */
function ofPerson(id: string, old: PersonPicture, { people, accounts }: Picture): readonly Difference[] {
  const now = people.get(id) ?? { ...old, accounts: [] };
  const words = (person: PersonPicture): Fields => ({ leftOn: person.leftOn, accounts: listOf(person.accounts.map((account) => accounts.get(account)!.login)), stays: person.stays && 'true', erased: person.erased ? 'true' : null });
  const changes = compare(words({ ...old, erased: false }), words(now)).filter(({ field }) => field !== 'accounts' || !now.erased);
  const reasons = reasonsOf(
    [old.accounts.some((account) => !now.accounts.includes(account)), 'ACCOUNT_RELEASED'],
    [old.leftOn !== null && now.leftOn === null, 'PERSON_RETURNED'],
    [now.stays !== old.stays, 'PERSON_STAYS'],
    [now.erased && !old.erased, 'PERSON_ERASED']
  );

  if (changes.length === 0 || (reasons.length === 0 && now.erased)) return [];

  return [{ keys: [`PERSON/${id}`], item: { kind: 'PERSON', target: { kind: 'PERSON', id }, name: old.name, reasons, why: null, changes } }];
}

type StoredAccount = Picture['accounts'] extends ReadonlyMap<string, infer A> ? A : never;

function ofAccount(id: string, old: StoredAccount, account: StoredAccount, { people }: Picture): Difference {
  const words = ({ purpose, responsibleId }: StoredAccount): Fields => ({ purpose, responsible: people.get(responsibleId ?? '')?.name ?? null });

  return { keys: [`ACCOUNT/${id}`], item: { kind: 'ACCOUNT', target: { kind: 'ACCOUNTS', id }, name: account.login, reasons: reasonsOf([account.purpose !== null && old.purpose === null, 'ACCOUNT_NOT_PERSONAL']), why: newText(account.purpose, old.purpose), changes: compare(words(old), words(account)) } };
}

function ofSource(id: string, { state, scopes, kindName }: Source): Difference {
  const target = { kind: 'SOURCE', id } as const;
  const keys = [`SOURCE/${id}`];

  if (state === 'REMOVED') return { keys, item: { kind: 'SOURCE_REMOVAL', target, name: `${kindName} ${id}`, reasons: ['SOURCE_REMOVED'], why: null, changes: [] } };

  return { keys, item: { kind: 'SOURCE_ADMISSION', target, name: `${kindName} ${id}`, reasons: reasonsOf([state === 'COUNTS', 'SOURCE_ADMITTED']), why: null, changes: [{ field: 'scopes', from: null, to: listOf(scopes.map(({ name }) => name)) }] } };
}

/** The first owner of the final decision counts at once. Every later one needs somebody else who approves. */
function ofArea(id: string, old: StoredArea | undefined, { owner }: StoredArea): Difference {
  const isDecider = id === 'decisions' && (old?.revision ?? 0) > 0 && owner !== null;

  return { keys: [`AREA/${id}`], item: { kind: 'AREA', target: { kind: 'AREA', id }, name: AREAS.find((area) => area.id === id)!.name, reasons: reasonsOf([isDecider, 'DECIDER_CHANGED']), why: null, changes: [{ field: 'owner', from: old?.owner?.name ?? null, to: owner?.name ?? null }] } };
}

function ofMethod(before: Company['method'], after: Company['method']): Difference {
  const words = ({ importanceNames, classes, likelihoods, impacts, levels, matrix, acceptable, decider, dueDays }: Company['method']): Fields => ({
    decider: decider?.name ?? null,
    acceptable: levels[acceptable]!,
    levels: listOf(levels),
    likelihoods: listOf(likelihoods),
    impacts: listOf(impacts),
    matrix: matrix.map((row) => row.map((level) => levels[level]!).join(', ')).join(' / '),
    importanceNames: listOf(importanceNames),
    classes: listOf(classes.map(({ name, importance }) => `${name}: ${importanceNames[rankOf(importance) - 1]!}`)),
    dueDays: Object.values(dueDays).join(', ')
  });
  const isShorter = Object.entries(after.dueDays).every(([level, days]) => days <= before.dueDays[level as keyof typeof before.dueDays]);
  const isAgreed = before.revision > 0 || before.decider !== null;
  const changes = compare(isAgreed ? words(before) : null, words(after));
  const isOnlyShorter = isAgreed && isShorter && changes.every(({ field }) => field === 'dueDays');

  // The suggested method was never agreed, so nothing of it counts as the state before.
  return { keys: ['METHOD/'], item: { kind: 'METHOD', target: { kind: 'METHOD', id: '' }, name: 'Risk method', reasons: isOnlyShorter ? [] : ['METHOD_CHANGED'], why: null, changes } };
}
