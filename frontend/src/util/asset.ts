import type { AssetSummary } from '../model/api.gen.ts';
import { byUrgency } from './square.ts';

type SuggestionGroup = { readonly key: string; readonly suggestion: NonNullable<AssetSummary['suggestion']>; readonly assets: readonly AssetSummary[] };

const PRESENT: readonly AssetSummary['state'][] = ['NEW', 'IN_USE', 'NOT_SEEN'];

/** Something that is gone or retired stays readable, but nobody has to sort or fix it. */
export function isPresent({ state }: Pick<AssetSummary, 'state'>): boolean {
  return PRESENT.includes(state);
}

/** Assets for which the server has the same idea stand together. */
export function groupSuggestions(assets: readonly AssetSummary[]): readonly SuggestionGroup[] {
  const groups = new Map<string, SuggestionGroup>();

  for (const asset of assets) {
    const { suggestion } = asset;

    if (!suggestion) continue;

    const key = suggestion.systemId ?? suggestion.reason;
    const group = groups.get(key);

    groups.set(key, { key, suggestion, assets: [...(group?.assets ?? []), asset] });
  }

  return [...groups.values()].toSorted((a, b) => b.assets.length - a.assets.length);
}

/** The most urgent controls first, so the red squares of a list stand below each other. */
export function sortControls(asset: AssetSummary): AssetSummary['controls'] {
  return asset.controls.toSorted(byUrgency);
}

/** The part that all names share, up to the last dash. Shorter ones would also catch the assets of other systems. */
export function commonStart(names: readonly string[]): string {
  const [first = '', ...rest] = names;
  let length = first.length;

  while (rest.some((name) => !name.startsWith(first.slice(0, length)))) length--;

  const start = first.slice(0, length);

  return start.slice(0, start.lastIndexOf('-') + 1);
}
