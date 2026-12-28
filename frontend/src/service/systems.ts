import { API } from '../constant/api.ts';
import { myWork, systemDetail, type Owner, type OwnerInput, type SystemChange, type SystemDetail } from '../model/api.gen.ts';
import { toDraft, toImpact } from '../util/impact.ts';
import { itemPath } from '../util/path.ts';
import { amend } from './amend.ts';
import { api, record } from './application.ts';

export function toInput({ personId, name }: Owner): OwnerInput {
  return { personId, name };
}

function toSystemChange({ state }: SystemDetail): SystemChange {
  const { recordedBy: _by, recordedAt: _at, sequence: _sequence, owner, operator, impact, ...change } = state;

  return { ...change, impact: impact && toImpact(toDraft(impact)), confirmImpact: false, owner: owner && toInput(owner), operator: operator && toInput(operator) };
}

/** Changes only the given values of a system. */
export function changeSystem(system: SystemDetail, change: Partial<SystemChange>): Promise<SystemDetail | null> {
  return amend({ path: itemPath(API.systems, system.id), schema: systemDetail, current: toSystemChange(system), change, toChange: toSystemChange });
}

/** The new owner has to accept it. An owner hands over, and the lead can also choose somebody for a system without an own owner. */
export async function giveSystem(id: string, owner: OwnerInput & { readonly personId: string }, lead: boolean): Promise<unknown> {
  if (!lead) return record('POST', `${API.ownerships}/SYSTEM/${encodeURIComponent(id)}/handover`, myWork, { to: owner.personId });

  return changeSystem(await api.read(itemPath(API.systems, id), systemDetail), { owner });
}

/** @param revision of the system that takes the assets. They leave the system where they are now */
export function putAssets(systemId: string, revision: number, assetIds: readonly string[], keepAdding: boolean, reason: string | null): Promise<SystemDetail | null> {
  return record('POST', itemPath(API.systems, systemId, 'assets'), systemDetail, { revision, assetIds, keepAdding, reason });
}
