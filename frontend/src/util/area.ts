import type { AreaId } from '../model/api.gen.ts';
import type { IconName } from '../constant/icons.ts';

export const AREA_ICONS: Readonly<Record<AreaId, IconName>> = { technology: 'code', people: 'person', contracts: 'vendor', security: 'risk', decisions: 'second' };

/** One person never has both of these. */
const SEPARATE: Partial<Readonly<Record<AreaId, AreaId>>> = { security: 'decisions', decisions: 'security' };

export function otherSide(id: AreaId): AreaId | null {
  return SEPARATE[id] ?? null;
}
