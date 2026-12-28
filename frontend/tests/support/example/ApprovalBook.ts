import type { ApprovedPolicy, PolicyApproval, PolicyApprovalResult, PolicyToApprove } from '../../../src/model/api.gen.ts';
import type { Moment } from './Book.ts';
import type { ExamplePerson } from './people.ts';
import type { PolicyBook } from './PolicyBook.ts';
import { Rejection } from './rejection.ts';

export const WINDOW_MS = 30_000;
const SHOWN_MS = 24 * 3_600_000;
/** Drafts that nobody approves in this state. */
const NOT_SUBMITTED = 'DRAFT_NOT_SUBMITTED';

type Stored = {
  readonly id: string;
  readonly moment: Moment;
  readonly inputs: readonly PolicyToApprove[];
  readonly policies: readonly ApprovedPolicy[];
  readonly isOver: boolean;
};

/** Approvals of the last seconds. Until the time is over, no policy has changed. */
export class ApprovalBook {
  private readonly policies: PolicyBook;
  private stored: readonly Stored[] = [];
  private number = 1;

  constructor(policies: PolicyBook) {
    this.policies = policies;
  }

  isWaiting(policyId: string): boolean {
    return this.stored.some(({ isOver, inputs }) => !isOver && inputs.some((input) => input.policyId === policyId));
  }

  list({ subject }: ExamplePerson, now: number): readonly PolicyApproval[] {
    return this.stored.filter(({ isOver, moment }) => !isOver || (moment.person.subject === subject && now - moment.at < SHOWN_MS)).map((item) => this.view(item, subject, now));
  }

  approve(inputs: readonly PolicyToApprove[], person: ExamplePerson, moment: Moment): PolicyApprovalResult {
    const checked = inputs.map((input) => ({ input, refusal: this.refusalOf(input, person) }));
    const accepted = checked.filter(({ refusal }) => refusal === null).map(({ input }) => input);
    const refused = checked.flatMap(({ input: { policyId }, refusal }) => (refusal ? [{ policyId, code: refusal.code, details: refusal.message }] : []));

    if (accepted.length === 0) return { approval: null, refused };

    const stored: Stored = { id: `approval-${this.number++}`, moment, inputs: accepted, policies: accepted.map(({ policyId, revision }) => ({ policyId, title: this.policies.find(policyId).draft!.text.title, revision, state: 'WAITING', code: null, details: null })), isOver: false };

    this.stored = [...this.stored, stored];

    return { approval: this.view(stored, person.subject, moment.at), refused };
  }

  stop(id: string, { subject }: ExamplePerson) {
    const found = this.stored.find((item) => item.id === id);

    if (!found) throw new Rejection(404, 'APPROVAL_NOT_FOUND', 'Nothing like this waits any more');
    if (found.moment.person.subject !== subject) throw new Rejection(403, 'ACCESS_DENIED', 'Only the person who approved can stop it');
    if (found.isOver && found.policies.every(({ state }) => state === 'IN_EFFECT')) throw new Rejection(409, 'APPROVAL_OVER', 'The policies are in effect');

    this.stored = this.stored.filter((item) => item !== found);
  }

  /** The server does this by itself when the time is over. The draft and the rules are checked once more. */
  publishDue(now: number) {
    const due = this.stored.filter(({ isOver, moment }) => !isOver && moment.at + WINDOW_MS <= now);

    due.forEach((item) => {
      const policies = item.policies.map((policy, index) => this.publish(policy, item.inputs[index]!, item.moment));
      const isDone = policies.every(({ state }) => state === 'IN_EFFECT');

      this.stored = this.stored.flatMap((other) => (other !== item ? [other] : isDone ? [] : [{ ...item, policies, isOver: true }]));
    });
  }

  private publish(policy: ApprovedPolicy, { policyId, revision, selfApprovalReason, mustRead }: PolicyToApprove, moment: Moment): ApprovedPolicy {
    try {
      this.policies.approve(policyId, revision, selfApprovalReason, mustRead ?? true, moment);

      return { ...policy, state: 'IN_EFFECT' };
    } catch (failure) {
      if (!(failure instanceof Rejection)) throw failure;

      return { ...policy, state: 'FAILED', code: failure.code, details: failure.message };
    }
  }

  private refusalOf({ policyId, revision, selfApprovalReason }: PolicyToApprove, { subject }: ExamplePerson): Rejection | null {
    const { draft } = this.policies.find(policyId);

    if (!draft) return new Rejection(404, 'DRAFT_NOT_FOUND', 'The policy has no draft');
    if (draft.revision !== revision) return new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed the draft after you read it');
    if (draft.state !== 'WAITING_FOR_APPROVAL' || this.isWaiting(policyId)) return new Rejection(409, NOT_SUBMITTED, 'Nobody has sent this draft');

    const isOwn = draft.authors.some((author) => author.subject === subject);

    return isOwn && !selfApprovalReason ? new Rejection(400, 'SELF_APPROVAL_REASON_REQUIRED', 'Say why nobody else approves it') : null;
  }

  private view({ id, moment, policies, isOver }: Stored, subject: string, now: number): PolicyApproval {
    const end = moment.at + WINDOW_MS;

    return { id, approver: moment.person.name, mine: moment.person.subject === subject, approvedAt: new Date(moment.at).toISOString(), effectiveAt: new Date(end).toISOString(), secondsLeft: isOver ? 0 : Math.max(0, Math.ceil((end - now) / 1000)), policies };
  }
}
