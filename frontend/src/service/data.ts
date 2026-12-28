import { API } from '../constant/api.ts';
import { dataDetail, type DataChange, type DataDetail, type DataSummary } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { amend } from './amend.ts';
import { toInput } from './systems.ts';

function toDataChange({ revision, name, description, dataClass, personal, owner, closed }: DataSummary): DataChange {
  return { revision, name, description, dataClass, personal, owner: owner && toInput(owner), closed, reason: null, replacedBy: null };
}

/** Changes only the given values of one kind of data. */
export function changeData(kind: DataSummary, change: Partial<DataChange>): Promise<DataDetail | null> {
  return amend({ path: itemPath(API.data, kind.id), schema: dataDetail, current: toDataChange(kind), change, toChange: ({ summary }) => toDataChange(summary) });
}
