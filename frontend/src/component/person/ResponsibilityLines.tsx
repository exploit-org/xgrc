import type { Responsibility } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { shortName } from '../../util/name.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { ICON_OF_KIND, pathOfKind } from './responsibility.ts';

type ResponsibilityLinesProps = {
  readonly items: readonly Responsibility[];
  readonly label: string;
  /** The list of one person says only what they are for each thing. */
  readonly personId?: string;
  readonly fold?: { readonly most: number; readonly first: number };
};

export function ResponsibilityLines({ items, label, personId, fold }: ResponsibilityLinesProps) {
  const words = text.people;
  const { shown, more } = useFold(items, false, fold);

  return (
    <>
      <Lines label={label}>
        {shown.map((item) => (
          <Line
            key={`${item.kind}/${item.id}`}
            name={`${item.kind}/${item.id}`}
            to={pathOfKind(item)}
            start={<Icon name={ICON_OF_KIND[item.kind]} />}
            title={shortName(item.name)}
            detail={[words.kinds[item.kind], !personId && doneBy(item)].filter(Boolean).join(', ')}
            end={personId ? roleOf(item, personId) : <NamedOwner item={item} />}
          />
        ))}
      </Lines>
      {more}
    </>
  );
}

/** An area is somebody’s at once, so nobody has to accept it. */
function NamedOwner({ item: { kind, owner, ownOwner } }: { readonly item: Responsibility }) {
  return (
    <>
      <span class={owner ? undefined : 'open-question'}>{owner?.name ?? text.common.nobody}</span>
      <OwnerPicture owner={owner} asked={kind !== 'AREA' && ownOwner !== null} />
    </>
  );
}

function doneBy({ kind, doneBy: person, machine }: Responsibility): string | null {
  if (person) return `${(kind === 'SYSTEM' ? text.assets.system.operator : text.common.doneBy).toLowerCase()} ${person.name}`;

  return machine ? text.control.machine : null;
}

function roleOf({ kind, owner }: Responsibility, personId: string): string {
  if (owner?.personId === personId) return text.common.owner;

  return kind === 'SYSTEM' ? text.assets.system.operator : text.common.doneBy;
}
