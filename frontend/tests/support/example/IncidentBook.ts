import type { ClockDoubt, CorrectionsInput, FieldChange, IncidentAssessmentInput, IncidentChange, IncidentClosing, IncidentDetail, IncidentNoteInput, IncidentReopening, IncidentRequest, IncidentRulesChange, IncidentStatement, IncidentTimes, NewHold, NewIncident, NotificationInput, Owner, Person, ProofInput, RetentionChange } from '../../../src/model/api.gen.ts';
import { snapshotOf, type Moment } from './Book.ts';
import type { Company } from './Company.ts';
import { INCIDENT_RULES, RETENTION } from './catalog.ts';
import type { StoredRetention, StoredRules } from './incidentRules.ts';
import { Rejection, requireRule } from './rejection.ts';

export type StoredDecision = { readonly done: boolean; readonly at: string | null; readonly reason: string | null; readonly proofs: readonly ProofInput[]; readonly decidedBy: Person; readonly decidedAt: string };
export type StoredEvent = { readonly at: string; readonly by: string; readonly kind: 'REPORTED' | 'NOTE' | 'CHANGE'; readonly number: number | null; readonly text: string | null; readonly proofs: readonly ProofInput[]; readonly changes: readonly FieldChange[]; readonly request?: StoredRequest };
/** Why somebody asked for a second person. Without a proposal nobody else was needed. */
export type StoredRequest = { readonly proposalId: string | null; readonly reasons: IncidentRequest['reasons']; readonly dutyId: string | null };
export type StoredIncident = {
  readonly id: string;
  readonly revision: number;
  readonly title: string;
  readonly description: string | null;
  readonly reportedBy: Owner;
  readonly reportedAt: string;
  readonly assessment: { readonly incident: boolean; readonly reason: string; readonly decidedBy: Person; readonly decidedAt: string } | null;
  readonly severity: string | null;
  readonly lead: Owner | null;
  readonly systems: readonly string[];
  readonly data: readonly string[];
  readonly personalData: IncidentDetail['personalData'];
  readonly times: IncidentTimes;
  readonly awareAt: string | null;
  readonly cause: string | null;
  readonly causeUnknown: boolean;
  readonly lessons: string | null;
  readonly noCorrections: string | null;
  readonly corrections: readonly string[];
  readonly decisions: ReadonlyMap<string, StoredDecision>;
  readonly closed: { readonly by: Person; readonly at: string } | null;
  readonly timeline: readonly StoredEvent[];
};
export type StoredHold = NewHold & { readonly id: string; readonly revision: number; readonly recordedBy: Person; readonly recordedAt: string; readonly endedAt: string | null };

const FIRST_TIMES = { began: null, contained: null, stopped: null, restored: null, dataLostSince: null };
/** Values that the timeline names. Texts are only in their own places. */
const NAMED = ['personalData', 'awareAt', 'causeUnknown'] as const;

/** Incidents, their rules, and how long everything stays. */
export class IncidentBook {
  readonly incidents = new Map<string, StoredIncident>();
  readonly holds = new Map<string, StoredHold>();
  statements: readonly IncidentStatement[] = [];
  rules: StoredRules = { ...INCIDENT_RULES, revision: 0 };
  retention: StoredRetention = { ...RETENTION, revision: 0 };
  /** Why the server deletes nothing now. */
  clock: ClockDoubt | null = null;
  private readonly company: Company;

  constructor(company: Company) {
    this.company = company;
  }

  snapshot(): () => void {
    const { statements, rules, retention, clock } = this;
    const undo = [snapshotOf(this.incidents), snapshotOf(this.holds)];

    return () => {
      undo.forEach((back) => back());
      Object.assign(this, { statements, rules, retention, clock });
    };
  }

  report({ title, description, noticedAt, systems, proofs }: NewIncident, personId: string, moment: Moment): string {
    const id = `inc-${this.incidents.size + 1}`;
    const at = timeOf(moment);

    requireRule(title.trim() !== '', 'title is empty');
    requireRule(noticedAt <= at, 'It cannot be noticed in the future');
    this.company.contents.use(proofs);
    this.incidents.set(id, {
      id,
      revision: 1,
      title,
      description,
      reportedBy: { personId, ...moment.person },
      reportedAt: at,
      assessment: null,
      severity: null,
      lead: null,
      systems,
      data: [],
      personalData: 'UNKNOWN',
      times: { ...FIRST_TIMES, noticed: noticedAt },
      awareAt: null,
      cause: null,
      causeUnknown: false,
      lessons: null,
      noCorrections: null,
      corrections: [],
      decisions: new Map(),
      closed: null,
      timeline: [{ at, by: moment.person.name, kind: 'REPORTED', number: null, text: description, proofs, changes: [] }]
    });

    return id;
  }

  assess(id: string, { revision, incident, reason, severity, lead, systems, data, personalData }: IncidentAssessmentInput, moment: Moment) {
    const before = this.find(id, revision);

    requireRule(reason.trim() !== '', 'reason is empty');
    requireRule(!incident || (severity !== null && lead !== null), 'An incident needs a level and a lead');

    const at = timeOf(moment);
    const awareAt = personalData === 'YES' ? (before.awareAt ?? at) : before.awareAt;

    this.save(before, { assessment: { incident, reason, decidedBy: moment.person, decidedAt: at }, severity, lead: lead && this.company.owner(lead, before.lead, moment.person.subject), systems, data, personalData, awareAt }, moment, [{ field: 'incident', from: null, to: String(incident) }]);
  }

  /** How many of its texts are gone. An open page with an older number still has one of them. */
  erasedTexts({ title, description, assessment, cause, lessons, noCorrections }: StoredIncident): number {
    return [title, description, assessment?.reason ?? null, cause, lessons, noCorrections].filter((words) => words !== null && this.company.contents.text(words).erased !== null).length;
  }

  change(id: string, { revision, erasedTexts, title, lead, reason: _reason, ...change }: IncidentChange, moment: Moment) {
    const before = this.find(id, revision);
    const { times } = change;

    if (erasedTexts !== this.erasedTexts(before)) throw outdated();

    const pairs = [[times.began, times.noticed], [times.began, times.contained], [times.stopped, times.restored]] as const;

    requireRule(pairs.every(([earlier, later]) => !earlier || !later || earlier <= later), 'The order of the times is wrong');
    requireRule(times.restored === null || times.stopped !== null, 'Nothing stopped');
    requireRule(change.personalData !== 'YES' || change.awareAt !== null, 'awareAt is empty');
    requireRule(change.awareAt === null || change.awareAt >= times.noticed, 'Nobody knows it before somebody noticed the incident');

    // Null keeps a text that was erased.
    const keep = (next: string | null, old: string | null) => next ?? (old !== null && this.company.contents.text(old).erased ? old : null);

    this.save(before, {
      ...change,
      title: keep(title, before.title) ?? '',
      description: keep(change.description, before.description),
      cause: keep(change.cause, before.cause),
      lessons: keep(change.lessons, before.lessons),
      noCorrections: keep(change.noCorrections, before.noCorrections),
      lead: lead && this.company.owner(lead, before.lead, moment.person.subject)
    }, moment);
  }

  note(id: string, { text, proofs }: IncidentNoteInput, moment: Moment) {
    const before = this.find(id);

    requireRule(text !== null || proofs.length > 0, 'A note needs words or a file');
    this.company.contents.use(proofs);
    this.addNote(before, text, proofs, moment);
  }

  /** The reason for the second person stays in the timeline, also when that person says no. */
  ask(id: string, reason: string, request: StoredRequest, moment: Moment) {
    this.addNote(this.find(id), reason, [], moment, request);
  }

  private addNote(before: StoredIncident, text: string | null, proofs: readonly ProofInput[], moment: Moment, request?: StoredRequest) {
    const number = before.timeline.filter(({ kind }) => kind === 'NOTE').length + 1;

    this.incidents.set(before.id, { ...before, timeline: [{ at: timeOf(moment), by: moment.person.name, kind: 'NOTE', number, text, proofs, changes: [], ...(request && { request }) }, ...before.timeline] });
  }

  notify(id: string, dutyId: string, { revision, done, at, reason, proofs }: NotificationInput, moment: Moment) {
    const before = this.find(id, revision);
    const duty = this.rules.duties.find((item) => item.id === dutyId);

    requireRule(duty !== undefined, 'There is no such duty');
    requireRule(done ? at !== null && proofs.length > 0 : reason !== null, 'Say when and show it, or say why not');
    this.company.contents.use(proofs);

    const decisions = new Map(before.decisions).set(dutyId, { done, at, reason, proofs, decidedBy: moment.person, decidedAt: timeOf(moment) });

    this.save(before, { decisions }, moment, [{ field: done ? 'told' : 'notTold', from: null, to: duty!.name }]);
  }

  correct(id: string, { revision, tasks }: CorrectionsInput, moment: Moment) {
    const before = this.find(id, revision);
    const first = [...this.company.tasks.keys()].filter((task) => task.startsWith('correction-')).length + 1;
    const added = tasks.map((task, index) => {
      const taskId = `correction-${first + index}`;

      this.company.tasks.set(taskId, { topic: 'correction', title: task.title, owner: this.company.owner(task.owner, null, moment.person.subject), intervalMonths: null, dueBy: task.dueBy, completion: null, closed: false, revision: 1, incidentId: id, completions: [] });

      return taskId;
    });

    this.save(before, { corrections: [...before.corrections, ...added], noCorrections: null }, moment, tasks.map(({ title }) => ({ field: 'corrections', from: null, to: title })));
  }

  close(id: string, { revision }: IncidentClosing, moment: Moment) {
    this.save(this.find(id, revision), { closed: { by: moment.person, at: timeOf(moment) } }, moment, [{ field: 'closed', from: null, to: 'true' }]);
  }

  reopen(id: string, { revision, reason }: IncidentReopening, moment: Moment) {
    this.addNote(this.find(id, revision), reason, [], moment, { proposalId: null, reasons: ['INCIDENT_REOPENED'], dutyId: null });
    this.save(this.find(id), { closed: null }, moment, [{ field: 'closed', from: 'true', to: 'false' }]);
  }

  changeRules({ revision, severities, duties }: IncidentRulesChange) {
    if (revision !== this.rules.revision) throw outdated();

    const named = <T extends { readonly id: string | null; readonly name: string }>(item: T) => ({ ...item, id: item.id ?? item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') });

    this.rules = { revision: revision + 1, severities: severities.map(named), duties: duties.map(named) };
  }

  changeRetention({ revision, files, incidents, leavers }: RetentionChange) {
    if (revision !== this.retention.revision) throw outdated();

    this.retention = { revision: revision + 1, files, incidents, leavers };
  }

  hold(input: NewHold, moment: Moment): string {
    const id = `hold-${this.holds.size + 1}`;

    this.holds.set(id, { ...input, id, revision: 1, recordedBy: moment.person, recordedAt: timeOf(moment), endedAt: null });

    return id;
  }

  endHold(id: string, moment: Moment) {
    this.holds.set(id, { ...this.holds.get(id)!, revision: 2, endedAt: timeOf(moment) });
  }

  find(id: string, revision?: number): StoredIncident {
    const incident = this.incidents.get(id);

    if (!incident) throw new Rejection(404, 'INCIDENT_NOT_FOUND', 'There is no such incident');
    if (revision !== undefined && revision !== incident.revision) throw outdated();

    return incident;
  }

  private save(before: StoredIncident, change: Partial<StoredIncident>, moment: Moment, said: readonly FieldChange[] = []) {
    const after = { ...before, ...change, revision: before.revision + 1 };
    const changes = [...said, ...this.changesBetween(before, after)];
    const by = moment.confirmedBy ? `${moment.person.name}, ${moment.confirmedBy}` : moment.person.name;
    const event: StoredEvent = { at: timeOf(moment), by, kind: 'CHANGE', number: null, text: null, proofs: [], changes };

    this.incidents.set(before.id, { ...after, timeline: changes.length === 0 ? before.timeline : [event, ...before.timeline] });
  }

  private changesBetween(before: StoredIncident, after: StoredIncident): readonly FieldChange[] {
    const nameOf = (id: string | null) => this.rules.severities.find((level) => level.id === id)?.name ?? null;
    const words = ({ lead, times, systems, severity, ...incident }: StoredIncident): Readonly<Record<string, string | null>> => ({
      ...Object.fromEntries(NAMED.map((field) => [field, incident[field] === null || incident[field] === false ? null : String(incident[field])])),
      severity: nameOf(severity),
      lead: lead?.name ?? null,
      systems: systems.map((id) => this.company.systems.get(id).name).join(', ') || null,
      ...times
    });
    const old = words(before);

    return Object.entries(words(after)).filter(([field, to]) => old[field] !== to).map(([field, to]) => ({ field, from: old[field] ?? null, to }));
  }
}

function timeOf({ at }: Moment): string {
  return new Date(at).toISOString();
}

function outdated(): Rejection {
  return new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed it in the meantime. Load it again');
}
