import type { DecidedProposal, DecisionResult, MissingRole, OwnConfirmation, ProposalDecisionInput, Proposals, ProposalView, Waiting } from '../../../src/model/api.gen.ts';
import type { Moment } from './Book.ts';
import type { Company } from './Company.ts';
import type { Difference } from './differences.ts';
import type { ExamplePerson } from './people.ts';
import { Rejection } from './rejection.ts';

type Stored = {
  readonly id: string;
  readonly author: ExamplePerson;
  readonly at: number;
  readonly differences: readonly Difference[];
  readonly important: boolean;
  /** Makes the change once more, on the state of that moment. */
  readonly run: (moment: Moment) => void;
};
/** Tries something and takes it back. */
type Attempt = (action: () => void) => boolean;

/** Changes that wait for a second person, and what became of the earlier ones. */
export class Confirmations {
  private readonly company: Company;
  private readonly attempt: Attempt;
  private waiting: readonly Stored[] = [];
  private decided: readonly (DecidedProposal & { readonly own: boolean })[] = [];
  private number = 1;

  constructor(company: Company, attempt: Attempt) {
    this.company = company;
    this.attempt = attempt;
  }

  /** A newer proposal about the same thing replaces the older one. */
  add(proposal: Omit<Stored, 'id'>): string {
    const id = `p-${this.number++}`;
    const isAbout = (keys: readonly string[]) => proposal.differences.some((difference) => difference.keys[0] === keys[0]);

    const isReplaced = ({ differences }: Stored) => differences.some(({ keys }) => isAbout(keys));

    this.waiting.filter(isReplaced).forEach((stored) => this.company.answers.set(stored.id, 'WITHDRAWN'));
    this.waiting = [...this.waiting.filter((stored) => !isReplaced(stored)), { ...proposal, id }];
    this.mark();

    return id;
  }

  remember(decided: DecidedProposal) {
    this.decided = [{ ...decided, own: decided.ownReason !== null }, ...this.decided];
  }

  list(viewer: ExamplePerson, seesAll: boolean): Proposals {
    const views = this.waiting.map((stored) => this.view(stored, viewer)).filter((view) => seesAll || view.mine || view.mayConfirm);

    return {
      waiting: views.toSorted((a, b) => Number(b.important) - Number(a.important) || a.proposedAt.localeCompare(b.proposedAt)),
      decided: this.decided.filter(({ author }) => seesAll || author === viewer.name).map(({ own: _own, ...decided }) => decided)
    };
  }

  countFor(viewer: ExamplePerson): number {
    return this.waiting.filter((stored) => this.view(stored, viewer).mayConfirm).length;
  }

  decide(decisions: readonly ProposalDecisionInput[], person: ExamplePerson, at: number): readonly DecisionResult[] {
    return decisions.map((decision) => {
      try {
        this.decideOne(decision, person, at);

        return { id: decision.id, done: true, code: null, details: null };
      } catch (failure) {
        if (!(failure instanceof Rejection)) throw failure;

        return { id: decision.id, done: false, code: failure.code, details: failure.message };
      }
    });
  }

  takeBack(id: string, person: ExamplePerson, at: number) {
    const stored = this.find(id);

    if (stored.author.id !== person.id) throw new Rejection(403, 'ACCESS_DENIED', 'Only the author takes it back');

    this.close(stored, { confirmed: false, comment: null, ownReason: null }, person, at);
    this.company.answers.set(id, 'WITHDRAWN');
  }

  ownConfirmations(): readonly OwnConfirmation[] {
    return this.decided.filter(({ own }) => own).map(({ items, decidedAt, decidedBy, ownReason }) => ({ at: decidedAt, person: decidedBy, title: items.map(({ name }) => name).join(', '), reason: ownReason!, target: items[0]!.target ?? { kind: 'SYSTEM' as const, id: idOf(items[0]!.name) } }));
  }

  private decideOne({ id, confirmed, comment, ownReason }: ProposalDecisionInput, person: ExamplePerson, at: number) {
    const stored = this.find(id);
    const { mayConfirm, blockedBy, ownOnly, outdated } = this.view(stored, person);

    if (blockedBy.length > 0) throw new Rejection(409, 'OTHER_APPROVER_EXISTS', `${blockedBy.join(', ')} can confirm it`);
    if (!mayConfirm) throw new Rejection(403, 'ACCESS_DENIED', 'Your role does not allow this');
    if (confirmed && ownOnly && !ownReason) throw new Rejection(400, 'SELF_APPROVAL_REASON_REQUIRED', 'Say why nobody else confirms it');
    if (confirmed && outdated) throw new Rejection(409, 'PROPOSAL_OUTDATED', 'Somebody changed it in the meantime');
    if (confirmed) stored.run({ person: { subject: stored.author.subject, name: stored.author.name }, at, confirmedBy: person.name });

    this.close(stored, { confirmed, comment, ownReason }, person, at);
    this.company.answers.set(id, confirmed ? 'CONFIRMED' : 'REFUSED');
  }

  private close(stored: Stored, answer: Pick<DecidedProposal, 'confirmed' | 'comment' | 'ownReason'>, person: ExamplePerson, at: number) {
    this.waiting = this.waiting.filter((item) => item !== stored);
    this.remember({ ...headOf(stored), ...answer, decidedBy: person.name, decidedAt: new Date(at).toISOString() });
    this.mark();
  }

  private find(id: string): Stored {
    const stored = this.waiting.find((item) => item.id === id);

    if (!stored) throw new Rejection(404, 'PROPOSAL_NOT_FOUND', 'Nothing like this waits any more');

    return stored;
  }

  private view(stored: Stored, viewer: ExamplePerson): ProposalView {
    const able = this.peopleFor(stored);
    const mine = stored.author.id === viewer.id;
    const others = able.filter((id) => id !== stored.author.id);
    const hasRight = able.includes(viewer.id);

    return {
      ...headOf(stored),
      important: stored.important,
      confirmers: this.namesOf(others.length > 0 ? others : able),
      missingRole: missingApprover(able),
      mine,
      mayConfirm: hasRight && (!mine || others.length === 0),
      ownOnly: mine && hasRight && others.length === 0,
      blockedBy: mine && hasRight ? this.namesOf(others) : [],
      outdated: !this.attempt(() => stored.run({ person: { subject: stored.author.subject, name: stored.author.name }, at: stored.at }))
    };
  }

  /** About a high risk only one person decides. Everything else goes to the approvers. */
  private peopleFor({ author, differences }: Stored): readonly string[] {
    const { decider } = this.company;
    const isRisk = differences.every(({ item }) => item.kind === 'RISK');

    if (isRisk) return decider?.personId ? [decider.personId] : [];

    // Whoever asks for another final decision never confirms it, also not alone. Whoever gets it may.
    const isDecider = differences.some(({ item }) => item.reasons.includes('DECIDER_CHANGED'));

    return [...this.company.people.values()].filter(({ id, active, roles }) => active && roles.includes('APPROVER') && !(isDecider && id === author.id)).map(({ id }) => id);
  }

  private namesOf(ids: readonly string[]): readonly string[] {
    return ids.map((id) => this.company.people.get(id)!.name);
  }

  /** So that the page of each thing knows what waits for it. */
  private mark() {
    this.company.waiting.clear();
    this.company.asked.clear();

    for (const stored of this.waiting) {
      const able = this.peopleFor(stored);
      const others = able.filter((id) => id !== stored.author.id);
      const waiting: Waiting = { id: stored.id, author: stored.author.name, proposedAt: new Date(stored.at).toISOString(), confirmers: this.namesOf(others.length > 0 ? others : able), missingRole: missingApprover(able) };

      for (const { keys, item } of stored.differences) {
        keys.forEach((key) => this.company.waiting.set(key, waiting));

        if (item.kind === 'CONTROL_DECISION') this.company.asked.set(keys[0]!, { reason: item.why ?? '', until: item.changes.find(({ field }) => field === 'until')?.to ?? null, by: { subject: stored.author.subject, name: stored.author.name } });
      }
    }
  }
}

/** Nobody has the role, and only the group in the sign-in gives it. */
export function missingApprover(able: readonly string[]): MissingRole | null {
  return able.length === 0 ? { role: 'APPROVER', group: 'xgrc-approvers' } : null;
}

/** The page that a new record has got at the confirmation. */
function idOf(name: string): string {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');
}

function headOf({ id, author, at, differences }: Stored) {
  return { id, author: author.name, proposedAt: new Date(at).toISOString(), items: differences.map(({ item }) => item) };
}
