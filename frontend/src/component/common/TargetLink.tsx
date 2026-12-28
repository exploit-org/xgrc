import type { Target } from '../../model/api.gen.ts';
import { pathOfTarget } from '../../util/target.ts';
import { Link } from './Link.tsx';

/** A name that leads to its page, or only the name if there is none. */
export function TargetLink({ target, name }: { readonly target: Target | null; readonly name: string }) {
  const path = target ? pathOfTarget(target) : undefined;

  return path ? <Link to={path}>{name}</Link> : <>{name}</>;
}
