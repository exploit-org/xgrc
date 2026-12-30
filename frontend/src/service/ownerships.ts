import { API } from '../constant/api.ts';
import { myWork, type OwnershipProposal } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { Proposed } from './ApiClient.ts';
import { api, cache, record } from './application.ts';

/** @return null when a second person has to confirm it first */
export function answerOffer(offer: OwnershipProposal, accept: boolean) {
  return record('POST', pathOf(offer), myWork, { accept });
}

/**
 * One after another. What is accepted stays so when a later one fails, and the page shows the rest.
 *
 * @return how many still wait for a second person
 */
export async function acceptAll(offers: readonly OwnershipProposal[], onDone: (count: number) => void): Promise<number> {
  let waiting = 0;

  try {
    for (const [index, offer] of offers.entries()) {
      const answer = await api.change('POST', pathOf(offer), myWork, { accept: true });

      if (answer instanceof Proposed) waiting += 1;

      onDone(index + 1);
    }
  } finally {
    cache.changed();
  }

  return waiting;
}

function pathOf({ kind, id }: OwnershipProposal): string {
  return itemPath(API.ownerships, kind, encodeURIComponent(id));
}
