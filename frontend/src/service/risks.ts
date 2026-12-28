import { API } from '../constant/api.ts';
import { riskDetail, type RiskChange, type RiskDetail } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { amend } from './amend.ts';

/** Every value goes back as it came. A rating that nobody touched never changes. */
export function toRiskChange({ state }: RiskDetail): RiskChange {
  const { method: _method, recordedBy: _by, recordedAt: _at, sequence: _sequence, owner, acceptance, transfer, ...change } = state;

  return {
    ...change,
    owner: owner && { personId: owner.personId, name: owner.name },
    transfer: transfer && { to: transfer.vendorId ? null : transfer.name, vendorId: transfer.vendorId, reference: transfer.reference },
    acceptance: acceptance && { reason: acceptance.reason, until: acceptance.until, exceptionReason: acceptance.exceptionReason }
  };
}

export function changeRisk(risk: RiskDetail, change: Partial<RiskChange>): Promise<RiskDetail | null> {
  return amend({ path: itemPath(API.risks, risk.summary.id), schema: riskDetail, current: toRiskChange(risk), change, toChange: toRiskChange });
}
