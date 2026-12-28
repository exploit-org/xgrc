import { contract } from '../openapi.mjs';
import type { ExamplePerson } from './people.ts';

type Operation = { readonly 'x-roles'?: readonly string[] };
type Rule = { readonly pattern: RegExp; readonly operations: Readonly<Record<string, Operation>> };

const PLACE = /\\\{\w+\\\}/g;

/** The contract says who may do what, so the example cannot allow something else than the server. */
const RULES: readonly Rule[] = Object.entries(contract.paths as Readonly<Record<string, Rule['operations']>>)
  .toSorted(([a], [b]) => a.split('{').length - b.split('{').length)
  .map(([path, operations]) => ({ pattern: new RegExp(`^${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(PLACE, '[^/]+')}$`), operations }));

/** @param isOwn whether the person looks after what the request is about. It is asked only when that matters */
export function isAllowed(method: string, path: string, person: ExamplePerson, isOwn: () => boolean): boolean {
  const roles = RULES.find(({ pattern }) => pattern.test(path))?.operations[method.toLowerCase()]?.['x-roles'] ?? [];

  return roles.includes('EMPLOYEE') || person.roles.some((role) => roles.includes(role)) || (roles.includes('OWNER') && isOwn());
}
