import { API } from '../constant/api.ts';
import { scope as scopeSchema, type Scope, type ScopeChange } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { api, record } from './application.ts';
import { isOutdated } from './amend.ts';

export function toScopeChange({ revision, sections, exclusions, periodFrom, periodTo, inUse }: Scope): ScopeChange {
  return { revision, sections: sections.filter(({ optional, chosen }) => optional && chosen).map(({ id }) => id), exclusions, periodFrom, periodTo, inUse };
}

/** Changes a scope on the newest state, because other pages of the same person change it too. */
export async function changeScope(frameworkId: string, change: (scope: ScopeChange) => Partial<ScopeChange>): Promise<void> {
  const save = async () => {
    const before = toScopeChange(await api.read(itemPath(API.scopes, frameworkId), scopeSchema));

    await record('PUT', itemPath(API.scopes, frameworkId), scopeSchema, { ...before, ...change(before) });
  };

  try {
    await save();
  } catch (cause) {
    if (!isOutdated(cause)) throw cause;

    await save();
  }
}
