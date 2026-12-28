import type { DataSummary, DataTag } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import type { DataClasses } from '../../util/data-class.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from '../common/Link.tsx';

/** Kinds of data, each with its class. */
export function DataTags({ data }: { readonly data: readonly DataTag[] }) {
  if (data.length === 0) return <span class="dim">{text.common.noneChosen}</span>;

  return (
    <ul class="data-tags">
      {data.map(({ id, name, className }) => (
        <li key={id}>
          <Link to={pathOf('data', { id })}>{name}</Link> <span class="dim">{className}</span>
        </li>
      ))}
    </ul>
  );
}

/** A vendor knows only the IDs of its data. The most sensitive ones come first, as for a system. */
export function tagsOf(ids: readonly string[], classes: DataClasses, kinds: readonly DataSummary[]): readonly DataTag[] {
  const position = ({ dataClass }: DataTag) => classes.findIndex(({ id }) => id === dataClass);

  return kinds.filter(({ id }) => ids.includes(id)).toSorted((a, b) => position(b) - position(a));
}
