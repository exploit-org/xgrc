import { API } from '../constant/api.ts';
import { assetDetail, type AssetDetail, type AssetRecordInput } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { record } from './application.ts';
import { toInput } from './systems.ts';

/** Changes only the given values that people keep about an asset. */
export function saveAssetRecord({ summary: { id, state, ownOwner }, revision, separate, note }: AssetDetail, change: Partial<AssetRecordInput>): Promise<AssetDetail | null> {
  return record('PUT', itemPath(API.assets, id, 'record'), assetDetail, { revision, separate, retired: state === 'RETIRED', note, owner: ownOwner && toInput(ownOwner), ...change });
}
