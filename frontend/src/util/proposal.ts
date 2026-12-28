import type { FieldChange, ProposalItem, ProposalView } from '../model/api.gen.ts';

type Reason = ProposalItem['reasons'][number];

/** These change what protection is measured by. Everything else makes it weaker. */
const RULES: readonly Reason[] = ['SOURCE_ADMITTED', 'OWN_ANSWERS', 'LINKS_CHANGED', 'METHOD_CHANGED', 'SCOPE_CHANGED', 'POLICY_EXTENDED', 'DECIDER_CHANGED'];
/** Nobody reads a longer list at once. The rest opens with one click, and only then there is a yes. */
export const FIRST_CHANGES = 6;

/** Whoever looks at the answers of an owner sees first what they lead to, and then the answers. */
const ANSWERS = ['importance', 'data', 'mtdMinutes', 'rtoMinutes', 'rpoMinutes'];

type Shown = Pick<ProposalItem, 'kind' | 'why' | 'changes'> & Partial<Pick<ProposalItem, 'name' | 'reasons'>>;

const SAID_ELSEWHERE: Partial<Record<ProposalItem['kind'], readonly string[]>> = { CONTROL_DECISION: ['kind', 'until'], SOURCE_ADMISSION: ['scopes'], SOURCE_REMOVAL: ['counts'], PERSON: ['stays', 'erased'], INCIDENT: ['closed', 'incident'] };

/**
 * The values that a person has to see. The reason and the name stand in their own places, a new record that is not closed
 * says nothing, and some kinds say their values in a sentence.
 */
export function changesToShow({ kind, name, reasons, why, changes }: Shown): readonly FieldChange[] {
  const isSaid = ({ field, from, to }: FieldChange) => (field === 'name' && from === null && to === name) || (SAID_ELSEWHERE[kind] ?? []).includes(field) || (why !== null && to === why) || (field === 'closed' && to === 'false');
  const withoutReason = (value: string | null) => (why !== null && value?.endsWith(`: ${why}`) ? value.slice(0, -why.length - 2) : value);

  const isAsked = ({ field }: FieldChange) => reasons?.includes('OWN_ANSWERS') === true && ANSWERS.includes(field);
  const placeOf = (change: FieldChange) => (isAsked(change) ? ANSWERS.indexOf(change.field) : ANSWERS.length);

  return changes
    .filter((change) => !isSaid(change))
    .toSorted((a, b) => placeOf(a) - placeOf(b))
    .map((change) => (kind === 'PERSON' && change.field === 'accounts' ? onlyDifference(change) : change))
    .map(({ field, from, to }) => ({ field, from, to: withoutReason(to) }));
}

const BETWEEN = ', ';

/** Of a list of accounts only the ones that come or go. The others would hide them. */
function onlyDifference({ field, from, to }: FieldChange): FieldChange {
  const [before, after] = [from, to].map((list) => list?.split(BETWEEN) ?? []) as [string[], string[]];
  const without = (list: readonly string[], other: readonly string[]) => list.filter((item) => !other.includes(item)).join(BETWEEN) || null;

  return { field, from: without(before, after), to: without(after, before) };
}

/** The person who gets the accounts that somebody else loses, or null when nobody does. */
export function takerOf(items: readonly ProposalItem[]): string | null {
  const people = items.filter(({ kind }) => kind === 'PERSON');
  const givers = people.filter(({ reasons }) => reasons.includes('ACCOUNT_RELEASED')).map(({ target }) => target?.id);
  const taker = people.find(({ target, changes }) => !givers.includes(target?.id) && changes.some(({ field }) => field === 'accounts'));

  return taker?.name ?? null;
}

type WithItems = Pick<ProposalView, 'items'>;

export function isWeaker({ items }: WithItems): boolean {
  return items.some(({ reasons }) => reasons.some((reason) => !RULES.includes(reason)));
}

export type Weight = 'weaker' | 'source' | 'question' | 'rules';

/** What kind of change it is, in the order of how much it matters. */
export function weightOf(proposal: WithItems): Weight {
  if (isWeaker(proposal)) return 'weaker';
  if (proposal.items.every(({ kind }) => kind === 'SOURCE_ADMISSION')) return 'source';

  return isQuestion(proposal) ? 'question' : 'rules';
}

export function countWeights(proposals: readonly WithItems[]): Readonly<Record<Weight, number>> {
  const weights = proposals.map(weightOf);
  const count = (weight: Weight) => weights.filter((item) => item === weight).length;

  return { weaker: count('weaker'), source: count('source'), question: count('question'), rules: count('rules') };
}

/** What needs the second person stands first. The rest only comes along. */
export function inOrder(items: readonly ProposalItem[]): readonly ProposalItem[] {
  return items.toSorted((a, b) => Number(b.reasons.length > 0) - Number(a.reasons.length > 0));
}

/** An entry from the time before a reason was needed. What an account is for, a new source or a policy that stays the same explains itself. */
export function lacksReason(item: ProposalItem): boolean {
  return !item.why && item.kind !== 'ACCOUNT' && (item.kind === 'METHOD' || isWeaker({ items: [item] }));
}

/** Something critical is looked at alone. Something outdated or own cannot be answered together with others. */
export function mayBeChosen({ mayConfirm, ownOnly, outdated, important }: ProposalView): boolean {
  return mayConfirm && ![ownOnly, outdated, important].includes(true);
}

export function countChanges({ items }: WithItems): number {
  return items.reduce((sum, item) => sum + changesToShow(item).length, 0);
}

/** Nothing changes, so the server describes the whole system. Somebody only looks whether it is as important as its owner says. */
export function isQuestion({ items }: WithItems): boolean {
  return items.every(({ kind, target, reasons, changes }) => kind === 'SYSTEM' && target !== null && reasons.join() === 'OWN_ANSWERS' && changes.some(({ field, from }) => field === 'name' && from === null));
}

/** How many changes of each item stand here at first. One question shows the same part of every item, so that none looks empty. */
export function sharesOf(proposal: WithItems, limit: number): readonly number[] {
  const counts = inOrder(proposal.items).map((item) => changesToShow(item).length);
  let left = limit;

  if (isQuestion(proposal)) return counts.map((count) => Math.min(count, Math.max(1, Math.floor(limit / counts.length))));

  return counts.map((count) => {
    const share = Math.min(count, left);

    left -= share;

    return share;
  });
}

type Parts = { readonly forMe: readonly ProposalView[]; readonly mine: readonly ProposalView[]; readonly others: readonly ProposalView[] };

/** Every proposal stands in one part only. The order comes from the server, the most important first. */
export function partsOf(waiting: readonly ProposalView[]): Parts {
  return {
    forMe: waiting.filter(({ mayConfirm }) => mayConfirm),
    mine: waiting.filter(({ mine, mayConfirm }) => mine && !mayConfirm),
    others: waiting.filter(({ mine, mayConfirm }) => !mine && !mayConfirm)
  };
}
