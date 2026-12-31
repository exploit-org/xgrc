import type { ContentUse, Hold, Home, IncidentClock, IncidentDetail, IncidentDuty, IncidentMeasure, IncidentNumbers, IncidentPage, IncidentRules, IncidentStatementPreview, IncidentStep, IncidentSummary, Retention, Task } from '../../../src/model/api.gen.ts';
import { addDays, addMonths, toDay } from '../../../src/util/calendar.ts';
import { minutesBetween } from '../../../src/util/moment.ts';
import type { StoredDecision, StoredIncident } from './IncidentBook.ts';
import { sha256 } from './ledger.ts';
import { requireRule } from './rejection.ts';
import { isReader, type ExamplePerson } from './people.ts';
import type { States } from './states.ts';

const ENOUGH_FOR_NUMBERS = 10;
const DAYS_OF_RECORDS = 400;
const MINUTE = 60_000;
const DAY = 1_440 * MINUTE;
const DAYS_TO_ASSESS = 3;
const LIMITED = { personalData: null, severity: null, systems: [], lead: null, detectMinutes: null, containMinutes: null, recoverMinutes: null, outageMinutes: null, nextDeadline: null, overdue: false, dismissal: null, waiting: null };

type FindTask = (id: string) => Task;

/** What the pages about incidents show. The rules follow the contract and not the code of the server. */
export class IncidentViews {
  private readonly states: States;
  private readonly findTask: FindTask;

  constructor(states: States, findTask: FindTask) {
    this.states = states;
    this.findTask = findTask;
  }

  private get book() {
    return this.states.company.incidents;
  }

  private all(): readonly StoredIncident[] {
    return [...this.book.incidents.values()].toSorted((a, b) => b.times.noticed.localeCompare(a.times.noticed));
  }

  private isAbout({ lead, systems }: StoredIncident, person: ExamplePerson): boolean {
    const { company } = this.states;

    return isReader(person) || lead?.subject === person.subject || systems.some((id) => company.systems.get(id).owner?.subject === person.subject);
  }

  isVisible(incident: StoredIncident, person: ExamplePerson): boolean {
    return this.isAbout(incident, person) || incident.reportedBy.subject === person.subject;
  }

  page(query: URLSearchParams, person: ExamplePerson): IncidentPage {
    const visible = this.all().filter((incident) => this.isVisible(incident, person));
    const has = (name: string, matches: (value: string) => boolean) => {
      const value = query.get(name);

      return value === null || matches(value);
    };
    const found = visible.filter(
      (incident) =>
        (query.has('state') ? stateOf(incident) === query.get('state') : stateOf(incident) !== 'DISMISSED') &&
        has('severity', (value) => incident.severity === value) &&
        has('systemId', (value) => incident.systems.includes(value)) &&
        has('q', (value) => `${incident.title} ${incident.id}`.toLowerCase().includes(value.toLowerCase()))
    );
    const first = Number(query.get('offset') ?? 0);
    const count = (state: IncidentSummary['state']) => visible.filter((incident) => stateOf(incident) === state).length;

    return {
      total: found.length,
      incidents: found.slice(first, first + Number(query.get('limit') ?? 100)).map((incident) => this.summary(incident, person)),
      counts: { reported: count('REPORTED'), open: count('OPEN'), recovered: count('RECOVERED'), closed: count('CLOSED'), dismissed: count('DISMISSED') },
      recordsSince: isReader(person) ? this.recordsSince() : null,
      numbers: isReader(person) ? this.numbers(found.filter((incident) => stateOf(incident) === 'CLOSED')) : null
    };
  }

  private summary(incident: StoredIncident, person: ExamplePerson): IncidentSummary {
    const { company } = this.states;
    const { id, title, reportedBy, reportedAt, times, severity, systems, lead, closed, assessment } = incident;
    const between = (from: string | null, to: string | null) => (from && to ? minutesBetween(from, to) : null);
    const open = this.duties(incident).filter(({ decision, deadline }) => decision === null && deadline !== null);
    const state = stateOf(incident);
    const head = { id, title: company.contents.text(title), state, reportedBy, reportedAt, noticedAt: times.noticed, closedAt: closed?.at ?? null };

    if (!this.isAbout(incident, person)) return { ...head, ...LIMITED };

    return {
      ...head,
      personalData: incident.personalData,
      severity: this.book.rules.severities.filter((level) => level.id === severity).map((level) => ({ id: level.id, name: level.name }))[0] ?? null,
      systems: systems.map((system) => ({ id: system, name: company.systems.get(system).name })),
      lead,
      detectMinutes: between(times.began, times.noticed),
      containMinutes: between(times.noticed, times.contained),
      recoverMinutes: between(times.noticed, times.restored),
      outageMinutes: between(times.stopped, times.restored),
      nextDeadline: isHandled(state) ? (open[0]?.deadline ?? null) : null,
      overdue: isHandled(state) && open.some((duty) => duty.state === 'OVERDUE'),
      dismissal: state === 'DISMISSED' && assessment ? { ...assessment, reason: company.contents.text(assessment.reason) } : null,
      waiting: this.states.waitingFor('INCIDENT', id)
    };
  }

  detail(id: string, person: ExamplePerson): IncidentDetail {
    const { company } = this.states;
    const { contents } = company;
    const incident = this.book.find(id);
    const summary = this.summary(incident, person);

    if (!this.isAbout(incident, person)) return { ...NOTHING, summary, revision: incident.revision, times: incident.times, limited: true };

    const leads = person.roles.includes('LEAD') || (incident.lead !== null && incident.lead.subject === person.subject);
    const duties = this.duties(incident);
    const missing = this.missingToClose(incident, duties);
    const kinds = incident.systems.flatMap((system) => company.systems.get(system).data).filter((kind) => !incident.data.includes(kind));
    const { incidents: months } = this.book.retention;
    const ended = incident.closed?.at ?? (summary.state === 'DISMISSED' ? incident.assessment!.decidedAt : null);

    return {
      summary,
      limited: false,
      erasedTexts: this.book.erasedTexts(incident),
      revision: incident.revision,
      description: contents.text(incident.description),
      assessment: incident.assessment && { ...incident.assessment, reason: contents.text(incident.assessment.reason) },
      data: this.states.dataTags(incident.data),
      suggestedData: this.states.dataTags([...new Set(kinds)]),
      personalData: incident.personalData,
      times: incident.times,
      awareAt: incident.awareAt,
      cause: contents.text(incident.cause),
      causeUnknown: incident.causeUnknown,
      lessons: contents.text(incident.lessons),
      corrections: incident.corrections.map(this.findTask),
      noCorrections: contents.text(incident.noCorrections),
      duties,
      closedBy: incident.closed?.by ?? null,
      nextStep: this.nextStep(incident, duties, missing),
      missingToClose: isHandled(summary.state) ? missing : [],
      delays: this.delays(incident, duties),
      timeline: incident.timeline.map(({ request, ...event }) => ({ ...event, request: request ? { reasons: request.reasons, dutyId: request.dutyId, state: request.proposalId === null ? ('CONFIRMED' as const) : (company.answers.get(request.proposalId) ?? ('WAITING' as const)) } : null, text: contents.text(event.text), proofs: event.proofs.map((proof) => contents.proof(proof)) })),
      held: [...this.book.holds.values()].some(({ endedAt, incidentId }) => endedAt === null && (incidentId === null || incidentId === id)),
      keptUntil: ended && months !== null ? addMonths(ended.slice(0, 10), months) : null,
      mayAssess: person.roles.includes('LEAD'),
      mayChange: leads,
      mayNote: leads,
      mayClose: leads
    };
  }

  /** Everything with a last moment that somebody missed, whether it is done now or not. */
  private delays(incident: StoredIncident, duties: readonly IncidentDuty[]): IncidentDetail['delays'] {
    const { now } = this.states;
    const all = [
      { kind: 'ASSESSMENT' as const, name: null, dueAt: new Date(Date.parse(incident.reportedAt) + DAYS_TO_ASSESS * DAY).toISOString(), doneAt: incident.assessment?.decidedAt ?? null },
      ...duties.flatMap(({ name, deadline, decision }) => (deadline ? [{ kind: 'NOTIFICATION' as const, name, dueAt: deadline, doneAt: decision?.at ?? decision?.decidedAt ?? null }] : [])),
      ...incident.corrections.map(this.findTask).map(({ title, dueBy, completion }) => ({ kind: 'CORRECTION' as const, name: title, dueAt: `${dueBy}T23:59:59.000Z`, doneAt: completion?.doneAt ?? null }))
    ];

    return all.filter(({ dueAt, doneAt }) => Date.parse(dueAt) < (doneAt ? Date.parse(doneAt) : now)).map((delay) => ({ ...delay, incidentId: incident.id })).toSorted((a, b) => a.dueAt.localeCompare(b.dueAt));
  }

  private duties(incident: StoredIncident): readonly IncidentDuty[] {
    const { severities, duties } = this.book.rules;
    const rank = (id: string | null) => severities.findIndex((level) => level.id === id);

    if (!incident.assessment?.incident) return [];

    return duties
      .filter(({ id, inUse, when }) => {
        const isBad = when.minSeverity === null || rank(incident.severity) <= rank(when.minSeverity);
        const isThere = when.systems.length === 0 || when.systems.some((system) => incident.systems.includes(system));

        return incident.decisions.has(id) || (inUse && isBad && isThere && (!when.personalData || incident.personalData !== 'NO'));
      })
      .map(({ when, inUse: _inUse, ...duty }) => {
        const start = duty.startsAt === 'NOTICED' ? incident.times.noticed : when.personalData ? incident.awareAt : (incident.awareAt ?? incident.assessment!.decidedAt);
        const deadline = start && duty.minutes !== null ? new Date(Date.parse(start) + duty.minutes * MINUTE).toISOString() : null;
        const decision = incident.decisions.get(duty.id) ?? null;

        return { ...duty, deadline, state: this.dutyState(decision, start, deadline), decision: decision && this.decision(decision), waiting: this.states.waitingFor('DUTY', `${incident.id}/${duty.id}`) };
      })
      .toSorted((a, b) => Number(a.decision !== null) - Number(b.decision !== null) || (a.deadline ?? '9').localeCompare(b.deadline ?? '9'));
  }

  private dutyState(decision: StoredDecision | null, start: string | null, deadline: string | null): IncidentDuty['state'] {
    if (decision) return decision.done ? 'DONE' : 'SKIPPED';
    if (start === null) return 'NOT_STARTED';

    return deadline !== null && Date.parse(deadline) < this.states.now ? 'OVERDUE' : 'RUNNING';
  }

  private decision({ reason, proofs, ...decision }: StoredDecision): NonNullable<IncidentDuty['decision']> {
    const { contents } = this.states.company;

    return { ...decision, reason: contents.text(reason), proofs: proofs.map((proof) => contents.proof(proof)) };
  }

  private missingToClose({ times, cause, causeUnknown, lessons, corrections, noCorrections, personalData }: StoredIncident, duties: readonly IncidentDuty[]): IncidentDetail['missingToClose'] {
    const checks = [
      ['CONTAINED', times.contained === null],
      ['RESTORED', times.stopped !== null && times.restored === null],
      ['CAUSE', cause === null && !causeUnknown],
      ['LESSONS', lessons === null],
      ['CORRECTIONS', corrections.length === 0 && noCorrections === null],
      ['PERSONAL_DATA', personalData === 'UNKNOWN'],
      ['NOTIFICATIONS', duties.some(({ decision }) => decision === null)]
    ] as const;

    return checks.filter(([, isMissing]) => isMissing).map(([code]) => code);
  }

  private nextStep(incident: StoredIncident, duties: readonly IncidentDuty[], missing: IncidentDetail['missingToClose']): IncidentStep {
    const step = (kind: IncidentStep['kind'], dutyId: string | null = null): IncidentStep => ({ kind, dutyId });
    const state = stateOf(incident);
    const running = duties.find((duty) => duty.decision === null && duty.waiting === null && duty.state !== 'NOT_STARTED');
    const has = (...codes: readonly IncidentDetail['missingToClose'][number][]) => codes.some((code) => missing.includes(code));

    const waits = this.states.waitingFor('INCIDENT', incident.id) !== null;

    if (state === 'REPORTED') return step(waits ? 'WAIT' : 'ASSESS');
    if (!isHandled(state)) return step('DONE');
    if (has('PERSONAL_DATA')) return step('PERSONAL_DATA');
    if (has('CONTAINED')) return step('CONTAIN');
    if (running) return step('NOTIFY', running.id);
    if (has('RESTORED')) return step('RESTORE');
    if (has('CAUSE', 'LESSONS')) return step('EXPLAIN');
    if (has('CORRECTIONS')) return step('CORRECT');

    return waits || missing.length > 0 ? step('WAIT') : step('CLOSE');
  }

  private numbers(closed: readonly StoredIncident[]): IncidentNumbers | null {
    if (closed.length < ENOUGH_FOR_NUMBERS) return null;

    const pairs = { DETECT: ['began', 'noticed'], CONTAIN: ['noticed', 'contained'], RECOVER: ['noticed', 'restored'], OUTAGE: ['stopped', 'restored'] } as const;

    return {
      closed: closed.length,
      measures: (Object.keys(pairs) as (keyof typeof pairs)[]).map((kind): IncidentMeasure => {
        const [from, to] = pairs[kind];
        const known = closed.flatMap(({ times, severity }) => (times[from] && times[to] ? [{ severity, minutes: minutesBetween(times[from], times[to]) }] : [])).toSorted((a, b) => a.minutes - b.minutes);

        return {
          kind,
          count: known.length,
          medianMinutes: known[Math.floor(known.length / 2)]?.minutes ?? null,
          longestMinutes: known.at(-1)?.minutes ?? null,
          levels: this.book.rules.severities.map(({ id, name }) => ({ severity: { id, name }, count: known.filter(({ severity }) => severity === id).length }))
        };
      })
    };
  }

  /** The ledger of the example began before its first incident. */
  private recordsSince(): string {
    return addDays(toDay(this.states.now), -DAYS_OF_RECORDS);
  }

  /** @param own only what the person leads, for the page of their own work */
  running(person: ExamplePerson, own: boolean): Pick<Home, 'clocks' | 'reports' | 'incidents'> {
    const handled = this.all().filter((incident) => isHandled(stateOf(incident)) && (!own || incident.lead?.subject === person.subject));
    const clocks = handled.flatMap((incident) =>
      this.duties(incident).flatMap(({ id, name, whom, deadline, state }): readonly IncidentClock[] => (state === 'RUNNING' || state === 'OVERDUE' ? [{ incidentId: incident.id, title: this.states.company.contents.text(incident.title), dutyId: id, duty: name, whom, deadline, state }] : []))
    );
    const reports = own && !person.roles.includes('LEAD') ? [] : this.all().filter((incident) => stateOf(incident) === 'REPORTED').toReversed();

    return {
      clocks: clocks.toSorted((a, b) => (a.deadline ?? '9').localeCompare(b.deadline ?? '9')),
      reports: reports.map((incident) => this.summary(incident, person)),
      incidents: handled.toSorted((a, b) => Number(b.personalData === 'UNKNOWN') - Number(a.personalData === 'UNKNOWN')).map((incident) => this.summary(incident, person))
    };
  }

  rules(): IncidentRules {
    const { revision, severities, duties } = this.book.rules;

    return {
      revision,
      severities: severities.map((level) => ({ ...level, incidents: this.all().filter(({ severity }) => severity === level.id).length })),
      duties: duties.map((duty) => ({ ...duty, incidents: this.all().filter(({ decisions }) => decisions.has(duty.id)).length })),
      waiting: this.states.waitingFor('INCIDENT_RULES', '')
    };
  }

  retention(): Retention {
    return { ...this.book.retention, waiting: this.states.waitingFor('RETENTION', ''), clock: this.book.clock };
  }

  holds(): readonly Hold[] {
    return [...this.book.holds.values()].map(({ name, ...hold }) => ({ ...hold, name: this.states.company.contents.text(name), waiting: this.states.waitingFor('HOLD', hold.id) }));
  }

  preview(from: string, to: string): IncidentStatementPreview {
    requireRule(to < toDay(this.states.now), 'The period is not over yet');

    // The day of the report counts, so nothing can come into a period that somebody has confirmed.
    const dayOf = ({ reportedAt }: StoredIncident) => toDay(Date.parse(reportedAt));
    const inside = this.all().filter((incident) => dayOf(incident) >= from && dayOf(incident) <= to);

    return {
      from,
      to,
      reports: inside.length,
      dismissed: inside.filter((incident) => stateOf(incident) === 'DISMISSED').length,
      incidents: inside.filter(({ assessment }) => assessment?.incident).length,
      digest: sha256(JSON.stringify([from, to, inside.map(({ id, revision }) => [id, revision])])),
      sourcesWatched: 4,
      gapDays: 2,
      brokenControls: this.states.controls().filter(({ status }) => status === 'BROKEN').length,
      gaps: [{ sourceId: 'aws-production', from, to: from }],
      current: this.book.statements[0] ?? null
    };
  }
}

/** Every record that would lose a text or a file. */
export function usesOf({ company: { contents, tasks, incidents } }: States, digest: string): readonly ContentUse[] {
  const isIt = (words: string | null) => words !== null && contents.text(words).digest === digest;
  const has = (texts: readonly (string | null)[], proofs: readonly { readonly fileHash: string | null }[]) => texts.some(isIt) || proofs.some(({ fileHash }) => fileHash === digest);
  const inIncidents = [...incidents.incidents.values()]
    .filter(({ title, description, assessment, cause, lessons, noCorrections, timeline, decisions }) => {
      const answers = [...decisions.values()];

      return has([title, description, assessment?.reason ?? null, cause, lessons, noCorrections, ...timeline.map(({ text }) => text), ...answers.map(({ reason }) => reason)], [...timeline, ...answers].flatMap(({ proofs }) => proofs));
    })
    .map(({ id, title, reportedAt }) => ({ target: { kind: 'INCIDENT' as const, id }, name: contents.text(title).text ?? id, at: reportedAt }));
  const inTasks = [...tasks].flatMap(([id, { title, completions }]) => completions.filter(({ result, proofs }) => has([result], proofs)).map(({ doneAt }) => ({ target: { kind: 'TASK' as const, id }, name: title, at: doneAt })));

  return [...inIncidents, ...inTasks];
}

/** For somebody who only reported it. */
const NOTHING: Omit<IncidentDetail, 'summary' | 'revision' | 'times' | 'limited'> = {
  description: null,
  assessment: null,
  data: [],
  suggestedData: [],
  personalData: 'UNKNOWN',
  awareAt: null,
  cause: null,
  causeUnknown: false,
  lessons: null,
  corrections: [],
  noCorrections: null,
  duties: [],
  closedBy: null,
  nextStep: { kind: 'WAIT', dutyId: null },
  missingToClose: [],
  delays: [],
  erasedTexts: 0,
  timeline: [],
  held: false,
  keptUntil: null,
  mayAssess: false,
  mayChange: false,
  mayNote: false,
  mayClose: false
};

export function stateOf({ assessment, closed, times }: StoredIncident): IncidentSummary['state'] {
  if (!assessment) return 'REPORTED';
  if (!assessment.incident) return 'DISMISSED';
  if (closed) return 'CLOSED';

  return times.contained !== null && (times.stopped === null || times.restored !== null) ? 'RECOVERED' : 'OPEN';
}

export function isHandled(state: IncidentSummary['state']): boolean {
  return state === 'OPEN' || state === 'RECOVERED';
}
