import { API } from '../../constant/api.ts';
import { dataSummary } from '../../model/api.gen.ts';
import { useMethod } from '../../service/user.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { ManyOf } from '../form/ManyOf.tsx';
import { tagsOf } from './DataTags.tsx';

const DATA = array(dataSummary);

type DataChecksProps = { readonly label: string; readonly value: readonly string[]; onChange(value: readonly string[]): void };

/** Which data something has, each kind with its class. */
export function DataChecks({ label, value, onChange }: DataChecksProps) {
  const method = useMethod();
  const kinds = useResource(API.data, DATA).data ?? [];
  const tags = tagsOf(kinds.map(({ id }) => id), method?.classes ?? [], kinds);

  return <ManyOf label={label} items={tags.map(({ id, name, className }) => ({ id, name, detail: className }))} value={value} onChange={onChange} />;
}
