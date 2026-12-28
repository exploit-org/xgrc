import type { IconName } from '../../constant/icons.ts';
import type { OwnershipProposal, Responsibility } from '../../model/api.gen.ts';
import { pathOf } from '../../util/route.ts';

type Kind = OwnershipProposal['kind'] | Responsibility['kind'];

export const ICON_OF_KIND: Readonly<Record<Kind, IconName>> = { AREA: 'person', DATA: 'database', SYSTEM: 'assets', OPERATOR: 'assets', ASSET: 'server', CONTROL: 'check', VENDOR: 'vendor', RISK: 'risk', TASK: 'person', POLICY: 'document', INCIDENT: 'incident' };
const PAGES = { DATA: 'data', SYSTEM: 'systems', OPERATOR: 'systems', ASSET: 'assets', CONTROL: 'controls', VENDOR: 'vendors', RISK: 'risks', TASK: 'tasks', POLICY: 'policies', INCIDENT: 'incidents' } as const;

/** The page of something that a person looks after. */
export function pathOfKind({ kind, id }: { readonly kind: Kind; readonly id: string }): string {
  if (kind === 'AREA') return pathOf('people');

  return pathOf(PAGES[kind], { id });
}
