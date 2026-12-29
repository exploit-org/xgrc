import { productOf } from './products.ts';
import type { AssetLocation } from '../../../src/model/api.gen.ts';
import { shortName } from '../../../src/util/name.ts';
import type { AssetData } from './data.ts';

/** The kind of the source that sees each of these. */
const KIND_OF_SOURCE: Readonly<Record<string, string>> = { 'aws-production': 'aws', 'aws-backups': 'aws', tinybarge: 'github', 'edge-1': 'linux' };
const ACCOUNT_AND_REGION = /^(\d{12}), ([\w-]+)$/;
const ACCOUNT = '482915067733';

/** The place in parts. The API has the name of an account as soon as a source knows it. */
export function locationOf({ name, place, seen }: Pick<AssetData, 'name' | 'place' | 'seen'>): AssetLocation {
  const [source = ''] = Object.keys(seen);
  const kind = KIND_OF_SOURCE[source] ?? 'aws';
  const [, account, region] = ACCOUNT_AND_REGION.exec(place) ?? [];

  if (kind === 'aws') return { kind, kindName: productOf(kind), account: account ?? ACCOUNT, accountName: null, region: region ?? null };

  return { kind, kindName: productOf(kind), account: kind === 'linux' ? name : (place === 'GitHub' ? name : place), accountName: null, region: null };
}

/** What fails inside, or the asset itself. */
export function subjectOf({ name }: Pick<AssetData, 'name'>, failed: readonly string[] = []): string {
  const [first, ...more] = failed;

  if (!first) return name;

  return more.length === 0 ? shortName(first) : `${shortName(first)} and ${more.length} more`;
}
