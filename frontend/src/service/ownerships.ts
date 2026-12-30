import { API } from '../constant/api.ts';
import { myWork, type OwnershipProposal } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { api, cache, record } from './application.ts';

/** @return null when a second person has to confirm it first */
export function answerOffer(offer: OwnershipProposal, accept: boolean) {
  return record('POST', pathOf(offer), myWork, { accept });
}

/** One after another. What is accepted stays so when a later one fails, and the page shows the rest. */
export async function acceptAll(offers: readonly OwnershipProposal[], onDone: (count: number) => void): Promise<void> {
  try {
    for (const [index, offer] of offers.entries()) {
      await api.change('POST', pathOf(offer), myWork, { accept: true });
      onDone(index + 1);
    }
  } finally {
    cache.changed();
  }
}

function pathOf({ kind, id }: OwnershipProposal): string {
  return itemPath(API.ownerships, kind, encodeURIComponent(id));
}
