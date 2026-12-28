import type { PersonSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { closedSignIns, isOpen, lacksSecondFactor, placesOf } from '../../util/account.ts';

const listOf = (accounts: PersonSummary['accounts']) => placesOf(accounts, text.people.providers).join(', ');

/** One sentence about what is wrong with the accounts of somebody, or null when nothing is. */
export function urgencyOf({ attention, accounts, sameAs }: PersonSummary): string | null {
  const words = text.people;
  const open = listOf(accounts.filter(isOpen));

  if (attention.includes('LOOKS_LEFT')) {
    const closed = listOf(closedSignIns(accounts));

    return open ? words.looksLeftOpen(closed, open) : words.looksLeft(closed);
  }

  if (attention.includes('LEFT_BUT_OPEN')) return words.canStillEnter(open);
  if (attention.includes('NO_SECOND_FACTOR')) return words.weakSignIn(listOf(accounts.filter(lacksSecondFactor)));

  return sameAs ? words.probablySame(sameAs.name) : null;
}
