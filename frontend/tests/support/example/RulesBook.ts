import { createHash } from 'node:crypto';
import type { Application, ApplicationRules, OfferedRules, RulesDecision, RulesState } from '../../../src/model/api.gen.ts';
import { APPLICATION, CHECKS, CONTROLS, isOfApplication } from './catalog.ts';

const digestOf = (text: string) => createHash('sha256').update(text).digest('hex');
const FIRST = digestOf('the first rules');
const WEAKER = digestOf('weaker rules');

/** Rules that applications bring, and the answers to them. The server compares files, and here the differences are written down. */
export class RulesBook {
  private readonly decisions = new Map<string, RulesDecision[]>();
  private readonly offered = new Map<string, OfferedRules[]>();
  private readonly approvers: readonly string[];

  /** @param known whether the CRM has been there for a while and brings a new version now */
  constructor(known: boolean, person: string, approvers: readonly string[], timeAgo: (days: number) => string) {
    this.approvers = approvers;

    if (!known) return;

    this.decisions.set(APPLICATION.kind, [{ digest: FIRST, agreed: true, person, at: timeAgo(12) }]);
    this.offered.set(APPLICATION.kind, [weakerVersion(timeAgo(0.1))]);
  }

  /** The first run of a collector brings the rules of an application that nobody knows yet. */
  bring(kind: string, sourceId: string, at: string) {
    if (!this.decisions.has(kind) && !this.offered.has(kind)) this.offered.set(kind, [firstVersion(sourceId, at)]);
  }

  stateOf(kind: string): RulesState | null {
    if (this.offered.get(kind)?.some(({ state }) => state === 'WAITING')) return 'WAITING';

    return this.inUse(kind) ? 'IN_USE' : null;
  }

  isKnown(kind: string): boolean {
    return this.inUse(kind) !== null;
  }

  list(kinds: readonly string[]): readonly Application[] {
    return kinds.map((kind) => ({ kind, name: nameOf(kind), known: this.isKnown(kind), waiting: this.stateOf(kind) === 'WAITING' }));
  }

  /** Without the controls, whose state only the company knows. */
  find(kind: string, mayDecide: boolean): Omit<ApplicationRules, 'controls'> {
    const decisions = this.decisions.get(kind) ?? [];
    const inUse = this.inUse(kind);

    return {
      kind,
      name: nameOf(kind),
      onServer: false,
      revision: decisions.length,
      inUse,
      inUseBy: inUse?.digest === FIRST ? [kind] : [],
      unusable: null,
      offered: this.offered.get(kind) ?? [],
      problems: [],
      decisions: decisions.toReversed(),
      mayDecide,
      approvers: this.approvers,
      missingRole: null
    };
  }

  /** @return the code of a refusal, or null */
  answer(kind: string, digest: string, { revision, agreed }: { readonly revision: number; readonly agreed: boolean }, person: string, at: string): string | null {
    const decisions = this.decisions.get(kind) ?? [];
    const offered = this.offered.get(kind) ?? [];

    if (revision !== decisions.length) return 'REVISION_OUTDATED';
    if (!offered.some((version) => version.digest === digest)) return 'RULES_REPLACED';

    this.decisions.set(kind, [...decisions, { digest, agreed, person, at }]);
    this.offered.set(kind, agreed ? offered.filter((version) => version.digest !== digest) : offered.map((version) => (version.digest === digest ? { ...version, state: 'DECLINED' } : version)));

    return null;
  }

  private inUse(kind: string): RulesDecision | null {
    return this.decisions.get(kind)?.findLast(({ agreed }) => agreed) ?? null;
  }
}

function nameOf(kind: string): string {
  return kind === APPLICATION.kind ? APPLICATION.name : kind;
}

function firstVersion(sourceId: string, receivedAt: string): OfferedRules {
  const controls = CONTROLS.filter(({ id }) => isOfApplication(id));

  return {
    digest: FIRST,
    state: 'WAITING',
    sources: [sourceId],
    receivedAt,
    changes: [
      { change: 'ADDED', part: 'APPLICATION', id: APPLICATION.kind, title: APPLICATION.name, weaker: false, fields: [{ field: 'NAME', before: null, after: APPLICATION.name, weaker: false }] },
      ...controls.map(({ id, title, objective }) => ({ change: 'ADDED' as const, part: 'CONTROL' as const, id, title, weaker: false, fields: [{ field: 'OBJECTIVE' as const, before: null, after: objective, weaker: false }] })),
      ...CHECKS.filter(({ controlId }) => isOfApplication(controlId)).map(({ id, title, why, severity }) => ({
        change: 'ADDED' as const,
        part: 'CHECK' as const,
        id,
        title,
        weaker: false,
        fields: [
          { field: 'WHY' as const, before: null, after: why, weaker: false },
          { field: 'SEVERITY' as const, before: null, after: severity, weaker: false },
          { field: 'EXPRESSION' as const, before: null, after: 'endsAt > observedAt', weaker: false },
          { field: 'MAX_AGE' as const, before: null, after: 'PT48H', weaker: false }
        ]
      }))
    ],
    instructions: [{ change: 'ADDED', id: 'crm.exports', title: 'Exports of customer data from the CRM', repairs: false, name: 'Console', language: null, when: [], places: [], before: null, text: 'In the CRM, open Data and then Exports\nCompare the names and the dates with this list' }]
  };
}

function weakerVersion(receivedAt: string): OfferedRules {
  return {
    digest: WEAKER,
    state: 'WAITING',
    sources: ['crm', 'crm-eu'],
    receivedAt,
    changes: [
      {
        change: 'CHANGED',
        part: 'CHECK',
        id: 'crm.exports-deleted',
        title: 'No export of customer data is past its date',
        weaker: true,
        fields: [
          { field: 'SEVERITY', before: 'HIGH', after: 'LOW', weaker: true },
          { field: 'EXPRESSION', before: 'endsAt > observedAt', after: 'endsAt > observedAt || !shared', weaker: true },
          { field: 'MAX_AGE', before: 'PT48H', after: 'PT2160H', weaker: true }
        ]
      },
      { change: 'REMOVED', part: 'CHECK', id: 'crm.customer-admins-protected', title: 'Every administrator of a customer has a second factor', weaker: true, fields: [{ field: 'WHY', before: 'A stolen password opens all data of this customer.', after: null, weaker: false }] },
      { change: 'ADDED', part: 'CONTROL', id: 'crm.backups', title: 'The CRM has a backup of each day', weaker: false, fields: [{ field: 'OBJECTIVE', before: null, after: 'Without a backup, a mistake of one person deletes the customer base for good.', weaker: false }] }
    ],
    instructions: [
      { change: 'ADDED', id: 'crm.exports-deleted', title: 'No export of customer data is past its date', repairs: true, name: 'Command', language: 'SHELL', when: [], places: ['item: name of the export'], before: null, text: '# Deletes the export and its copies\ncrm exports delete ${item} --with-copies' },
      { change: 'CHANGED', id: 'crm.exports', title: 'Exports of customer data from the CRM', repairs: false, name: 'Console', language: null, when: [], places: [], before: 'In the CRM, open Data and then Exports', text: 'In the CRM, open Reports and then Exports' }
    ]
  };
}
