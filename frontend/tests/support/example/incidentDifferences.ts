import type { FieldChange, ProposalItem } from '../../../src/model/api.gen.ts';
import type { Company } from './Company.ts';
import type { Difference } from './differences.ts';
import type { StoredHold, StoredIncident } from './IncidentBook.ts';
import type { StoredRetention, StoredRules } from './incidentRules.ts';
import { usesOf } from './incidentViews.ts';
import type { States } from './states.ts';

type Reason = ProposalItem['reasons'][number];
type Fields = Readonly<Record<string, string | null>>;

export type IncidentPicture = {
  readonly incidents: ReadonlyMap<string, StoredIncident>;
  readonly holds: ReadonlyMap<string, StoredHold>;
  readonly erased: ReadonlySet<string>;
  readonly rules: StoredRules;
  readonly retention: StoredRetention;
  readonly critical: ReadonlySet<string>;
  readonly systemNames: ReadonlyMap<string, string>;
  contentName(id: string): string;
  contentUses(id: string): readonly string[];
};

const FOR_GOOD = Number.MAX_SAFE_INTEGER;
const PERIODS = ['files', 'incidents', 'leavers'] as const;

export function incidentsOf({ incidents, contents, systems }: Company, states: States): IncidentPicture {
  return {
    incidents: new Map(incidents.incidents),
    holds: new Map(incidents.holds),
    erased: new Set(contents.erased.keys()),
    rules: incidents.rules,
    retention: incidents.retention,
    critical: new Set(systems.ids().filter((id) => states.systemImportance(id).importance === 'CRITICAL')),
    systemNames: new Map(systems.all().map(({ id, state }) => [id, state.name])),
    contentName: (id) => contents.nameOf(id),
    contentUses: (id) => usesOf(states, id).map(({ name }) => name)
  };
}

/** What about incidents needs a second person, as the contract says. */
export function incidentDifferences(before: IncidentPicture, after: IncidentPicture): readonly Difference[] {
  const changed = [...after.incidents].flatMap(([id, incident]) => {
    const old = before.incidents.get(id);

    return old && old !== incident ? [...ofIncident(old, incident, after), ...ofDuties(old, incident, after.rules)] : [];
  });
  const erased = [...after.erased].filter((id) => !before.erased.has(id)).map((id) => itemOf('CONTENT_ERASURE', { kind: 'EVIDENCE', id }, before.contentName(id), ['CONTENT_ERASED'], [{ field: 'erasedFrom', from: null, to: before.contentUses(id).join(', ') }]));
  const ended = [...after.holds.values()].filter(({ id, endedAt }) => endedAt !== null && before.holds.get(id)?.endedAt === null).map(({ id, name }) => itemOf('HOLD', { kind: 'HOLD', id }, name, ['HOLD_ENDED'], []));

  return [...changed, ...erased, ...ended, ...ofRules(before.rules, after.rules), ...ofRetention(before.retention, after.retention)];
}

function itemOf(kind: ProposalItem['kind'], target: NonNullable<ProposalItem['target']>, name: string, reasons: readonly Reason[], changes: readonly FieldChange[], key = `${target.kind}/${target.id}`): Difference {
  return { keys: [key], item: { kind, target, name, reasons, why: null, changes } };
}

function compare(before: Fields, after: Fields): readonly FieldChange[] {
  return Object.entries(after).filter(([field, to]) => before[field] !== to).map(([field, to]) => ({ field, from: before[field] ?? null, to }));
}

function ofIncident(old: StoredIncident, now: StoredIncident, { rules, critical, systemNames }: IncidentPicture): readonly Difference[] {
  const rank = (id: string | null) => rules.severities.findIndex((level) => level.id === id);
  const level = rules.severities[rank(now.severity)];
  const isFirst = old.assessment !== now.assessment;
  const isDangerous = now.personalData !== 'NO' || now.systems.some((id) => critical.has(id));
  const found: readonly (readonly [boolean, Reason])[] = [
    [isFirst && now.assessment?.incident === false && isDangerous, 'INCIDENT_DISMISSED'],
    [old.severity !== null && now.severity !== null && rank(now.severity) > rank(old.severity), 'INCIDENT_LOWERED'],
    [old.closed === null && now.closed !== null && level?.confirmClosing === true, 'INCIDENT_CLOSED'],
    [old.personalData === 'YES' && now.personalData === 'NO', 'INCIDENT_NOT_PERSONAL'],
    [!isFirst && old.systems.some((id) => !now.systems.includes(id)), 'INCIDENT_NARROWED'],
    [old.awareAt !== null && old.personalData === now.personalData && (now.awareAt === null || now.awareAt > old.awareAt), 'INCIDENT_CLOCK_MOVED']
  ];
  const reasons = found.filter(([holds]) => holds).map(([, reason]) => reason);
  const words = ({ severity, personalData, awareAt, systems, lead }: StoredIncident): Fields => ({ severity: rules.severities[rank(severity)]?.name ?? null, personalData, awareAt, systems: systems.map((id) => systemNames.get(id) ?? id).join(', ') || null, lead: lead?.name ?? null });

  return reasons.length > 0 ? [itemOf('INCIDENT', { kind: 'INCIDENT', id: now.id }, now.title, reasons, compare(words(old), words(now)))] : [];
}

function ofDuties(old: StoredIncident, now: StoredIncident, { duties }: StoredRules): readonly Difference[] {
  return [...now.decisions].filter(([id, { done }]) => !done && old.decisions.get(id) !== now.decisions.get(id)).map(([id, { reason }]) => {
    const name = duties.find((duty) => duty.id === id)?.name ?? id;
    const { item, keys } = itemOf('INCIDENT', { kind: 'INCIDENT', id: now.id }, now.title, ['NOTIFICATION_SKIPPED'], [{ field: 'notTold', from: null, to: name }], `DUTY/${now.id}/${id}`);

    return { keys: [`INCIDENT/${now.id}`, ...keys], item: { ...item, why: reason } };
  });
}

function ofRules(old: StoredRules, now: StoredRules): readonly Difference[] {
  if (old === now) return [];

  const minutes = (value: number | null) => value ?? 0;
  const rank = (rules: StoredRules, id: string | null) => (id === null ? FOR_GOOD : rules.severities.findIndex((level) => level.id === id));
  const isDutyWeaker = old.duties.some((duty) => {
    const next = now.duties.find(({ id }) => id === duty.id);

    if (!duty.inUse) return false;
    if (!next?.inUse || minutes(next.minutes) > minutes(duty.minutes)) return true;

    return (next.when.personalData && !duty.when.personalData) || rank(now, next.when.minSeverity) < rank(old, duty.when.minSeverity) || (next.when.systems.length > 0 && duty.when.systems.length === 0);
  });
  const isLevelWeaker = old.severities.some((level) => {
    const next = now.severities.find(({ id }) => id === level.id);

    return !next || (level.confirmClosing && !next.confirmClosing);
  });
  const dutyWords = ({ whom, minutes: limit, when, inUse }: StoredRules['duties'][number]) => (inUse ? [whom, limit === null ? 'as soon as possible' : `${limit / 60} h`, when.personalData && 'personal data'].filter(Boolean).join(', ') : null);
  const words = ({ severities, duties }: StoredRules): Fields => ({
    ...Object.fromEntries(severities.map(({ name, confirmClosing }) => [name, confirmClosing ? 'a second person confirms closing' : 'one person closes'])),
    ...Object.fromEntries(duties.map((duty) => [duty.name, dutyWords(duty)]))
  });
  const [before, after] = [words(old), words(now)];
  const gone = Object.keys(before).filter((name) => !(name in after)).map((name) => ({ field: name, from: before[name] ?? null, to: null }));

  return isDutyWeaker || isLevelWeaker ? [itemOf('INCIDENT_RULES', { kind: 'INCIDENT_RULES', id: '' }, 'Incident rules', ['INCIDENT_RULES_WEAKENED'], [...compare(before, after), ...gone])] : [];
}

function ofRetention(old: StoredRetention, now: StoredRetention): readonly Difference[] {
  const isShorter = PERIODS.some((kind) => (now[kind] ?? FOR_GOOD) < (old[kind] ?? FOR_GOOD));
  const words = (periods: StoredRetention): Fields => Object.fromEntries(PERIODS.map((kind) => [kind, periods[kind] === null ? null : String(periods[kind])]));

  return isShorter ? [itemOf('RETENTION', { kind: 'RETENTION', id: '' }, 'Storage time', ['RETENTION_SHORTENED'], compare(words(old), words(now)))] : [];
}
