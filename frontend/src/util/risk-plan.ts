import type { Method, RiskAcceptanceInput, RiskChange, RiskLevel, RiskProtection, RiskState, RiskTransferInput } from '../model/api.gen.ts';
import { addMonths } from './calendar.ts';
import { isAboveLimit, isHigher, isRated, type Rating } from './rating.ts';

export type Treatment = RiskState['treatment'];
export const TREATMENTS: readonly Treatment[] = ['MITIGATE', 'ACCEPT', 'TRANSFER', 'AVOID'];
/** Somebody has to finish these two. The others hold at once. */
export const isWork = (treatment: Treatment) => treatment === 'MITIGATE' || treatment === 'AVOID';

export type Acceptance = { readonly reason: string; readonly until: string; readonly exception: string };
/** Everything that the four decisions ask for. What the chosen one does not need stays out of the request. */
export type Plan = {
  readonly treatment: Treatment;
  readonly reason: string;
  readonly protections: readonly RiskProtection[];
  readonly dueBy: string;
  readonly acceptance: Acceptance;
  readonly to: string;
  readonly vendorId: string | null;
  readonly reference: string;
  readonly avoidance: string;
  readonly residual: Rating;
};
export type PlanField = 'reason' | 'dueBy' | 'to' | 'avoidance' | 'residual' | 'accept' | 'exception' | 'until';
export type PlanProblem = 'required' | 'choose' | 'dateFuture' | 'dateYear' | 'notHigher' | 'onlyDecider';

const LONGEST_MONTHS = 12;
const NOT_RATED: Rating = { likelihood: null, impact: null };

export function emptyPlan(today: string, protections: readonly RiskProtection[]): Plan {
  return { treatment: 'MITIGATE', reason: '', protections, dueBy: '', acceptance: { reason: '', until: addMonths(today, LONGEST_MONTHS), exception: '' }, to: '', vendorId: null, reference: '', avoidance: '', residual: NOT_RATED };
}

/** The present answers. Another decision starts without what only the old one knew. */
export function planOf(state: RiskState, today: string): Plan {
  const { treatment, reason, protections, dueBy, acceptance, transfer, avoidance, residual } = state;
  const empty = emptyPlan(today, protections);

  return {
    ...empty,
    treatment,
    reason: reason ?? '',
    dueBy: dueBy ?? '',
    acceptance: acceptance ? { reason: acceptance.reason, until: acceptance.until, exception: acceptance.exceptionReason ?? '' } : empty.acceptance,
    to: transfer?.name ?? '',
    vendorId: transfer?.vendorId ?? null,
    reference: transfer?.reference ?? '',
    avoidance: avoidance ?? '',
    // Whoever lives with a risk has never said what would remain of it.
    residual: treatment === 'ACCEPT' ? NOT_RATED : residual
  };
}

type Situation = { readonly method: Method; readonly level: Rating; readonly today: string; readonly decides: boolean; /** The same person has rated the risk. */ readonly alone: boolean };

export function problemsOfPlan(plan: Plan, situation: Situation): Partial<Record<PlanField, PlanProblem>> {
  const { method, level, today } = situation;
  const above = isAboveLimit(method, level);

  switch (plan.treatment) {
    case 'ACCEPT':
      return above ? problemsOfAcceptance(plan.acceptance, situation) : keep({ reason: isEmpty(plan.reason) ? 'required' : null });
    case 'MITIGATE':
      return keep({ dueBy: dayProblem(plan.dueBy, today, above), residual: residualProblem(plan.residual, situation) });
    case 'TRANSFER':
      return keep({ to: isEmpty(plan.to) ? 'required' : null, residual: residualProblem(plan.residual, situation) });
    case 'AVOID':
      return keep({ avoidance: isEmpty(plan.avoidance) ? 'required' : null, dueBy: dayProblem(plan.dueBy, today, above) });
  }
}

function problemsOfAcceptance({ reason, until, exception }: Acceptance, { decides, alone, today }: Situation): Partial<Record<PlanField, PlanProblem>> {
  if (!decides) return { accept: 'onlyDecider' };

  return keep({ accept: isEmpty(reason) ? 'required' : null, exception: alone && isEmpty(exception) ? 'required' : null, until: dayProblem(until, today, true) });
}

function residualProblem(residual: Rating, { method, level }: Situation): PlanProblem | null {
  if (!isRated(residual)) return 'choose';

  return isHigher(method, residual, level) ? 'notHigher' : null;
}

/** A plan of a small risk needs no day. A chosen one has to come, and within a year. */
export function dayProblem(day: string, today: string, needed: boolean): PlanProblem | null {
  if (day === '') return needed ? 'required' : null;
  if (day <= today) return 'dateFuture';

  return day > addMonths(today, LONGEST_MONTHS) ? 'dateYear' : null;
}

const isEmpty = (value: string) => value.trim() === '';

function keep(found: Partial<Record<PlanField, PlanProblem | null>>): Partial<Record<PlanField, PlanProblem>> {
  return Object.fromEntries(Object.entries(found).filter(([, problem]) => problem !== null)) as Partial<Record<PlanField, PlanProblem>>;
}

type Decided = Pick<RiskChange, 'treatment' | 'residual' | 'reason' | 'protections' | 'acceptance' | 'dueBy' | 'transfer' | 'doneOn' | 'avoidance'>;

/** What the decision writes down. A finished plan starts again, because a new answer is a new plan. */
export function toDecision(plan: Plan, level: RiskLevel, method: Method): Decided {
  const { treatment, reason, protections, dueBy, residual, avoidance } = plan;
  const accepted = treatment === 'ACCEPT' && isAboveLimit(method, level);

  return {
    treatment,
    protections,
    reason: treatment === 'ACCEPT' && !accepted ? reason.trim() : null,
    residual: residualOf(treatment, residual, level),
    acceptance: accepted ? toAcceptance(plan.acceptance) : null,
    dueBy: isWork(treatment) ? dueBy || null : null,
    doneOn: null,
    transfer: treatment === 'TRANSFER' ? toTransfer(plan) : null,
    avoidance: treatment === 'AVOID' ? avoidance.trim() : null
  };
}

/** Accepting changes nothing. What the company does not do any more almost never happens, and as bad as before. */
function residualOf(treatment: Treatment, residual: Rating, { likelihood, impact }: RiskLevel): RiskLevel {
  if (treatment === 'AVOID') return { likelihood: 0, impact };

  return treatment !== 'ACCEPT' && isRated(residual) ? { likelihood: residual.likelihood, impact: residual.impact } : { likelihood, impact };
}

function toAcceptance({ reason, until, exception }: Acceptance): RiskAcceptanceInput {
  return { reason: reason.trim(), until, exceptionReason: exception.trim() || null };
}

function toTransfer({ to, vendorId, reference }: Plan): RiskTransferInput {
  return { to: vendorId ? null : to.trim(), vendorId, reference: reference.trim() || null };
}
