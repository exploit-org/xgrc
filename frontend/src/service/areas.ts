import { API } from '../constant/api.ts';
import { area as areaSchema, myWork, started, type Area, type AreaId, type StartOwner } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { api, cache, record, recordAtOnce } from './application.ts';

/** The area belongs to the person at once. Only the final decision waits for a second person. */
export function giveArea({ id, revision }: Pick<Area, 'id' | 'revision'>, personId: string): Promise<Area | null> {
  return record('PUT', itemPath(API.areas, id), areaSchema, { revision, personId });
}

/** The person has seen what they own, and where they can give it back. Whoever is back on Home already reads it again. */
export async function openedAreas(): Promise<void> {
  await api.tell(`${API.areas}/opened`);
  cache.changed();
}

/** Back to the lead, who reads the reason. */
export function refuseArea(id: AreaId, reason: string) {
  return recordAtOnce('POST', itemPath(API.areas, id, 'refusal'), myWork, { reason });
}

export function startCompany(areas: readonly StartOwner[]) {
  return recordAtOnce('POST', API.start, started, { areas });
}
