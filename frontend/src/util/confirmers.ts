import type { MissingRole } from '../model/api.gen.ts';
import { text } from '../text/text.ts';

/** Whom something waits for. When nobody has the role yet, the group in the company sign-in is the way on. */
export function waitsFor(names: readonly string[], missingRole: MissingRole | null): string {
  const words = text.approvals;

  return missingRole ? words.nobodyYet(text.access.roles[missingRole.role], missingRole.group) : words.waitsFor(names);
}
