import type { Change, Method } from '../../model/api.gen.ts';
import { useUser } from '../../service/user.ts';
import { raterOf } from '../../util/rating.ts';

/** Only the person whom the method names accepts a high risk. */
export function useDecides(decider: Method['decider']): boolean {
  const { subject } = useUser();

  return decider !== null && decider.subject === subject;
}

/** Whoever also rated the risk has nobody to check them, so the auditor reads why. */
export function useIsAlone(history: readonly Change[]): boolean {
  const { name } = useUser();

  return raterOf(history) === name;
}
