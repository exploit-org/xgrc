import type { Owner } from '../model/api.gen.ts';
import { text } from '../text/text.ts';

/** The owner as a choice in a filter or a group. What belongs to nobody is a choice too. */
export function ownerChoice(owner: Owner | null): { readonly id: string; readonly name: string } {
  return owner ? { id: owner.personId ?? owner.name, name: owner.name } : { id: '', name: text.common.nobody };
}
