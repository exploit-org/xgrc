import type { Area } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOfTarget } from '../../util/target.ts';
import { Avatar } from '../common/Avatar.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Squares } from '../common/Square.tsx';

/** Who answers for what, and how it stands: what works, what is broken, and what is only planned. */
export function AreaLines({ areas }: { readonly areas: readonly Area[] }) {
  const words = text.owners;

  return (
    <Lines class="lines area-lines" label={words.areas}>
      {areas.map((area) => {
        const { id, name, owner, counts, controls } = area;

        return (
          <Line
            key={id}
            name={`area/${id}`}
            to={pathOfTarget({ kind: 'AREA', id })}
            start={<Avatar name={owner?.name ?? null} waiting={isUnseen(area)} silent />}
            title={
              <>
                {name}
                <small>{ownerWords(area)}</small>
              </>
            }
            detail={controls && <Squares controls={controls} silent />}
            end={counts && words.counts(counts)}
          />
        );
      })}
    </Lines>
  );
}

export function isUnseen({ owner, seen, mine }: Area): boolean {
  return owner !== null && !seen && !mine;
}

/** The person answers for it at once, and the lead learns whether they know. */
function ownerWords(area: Area): string {
  const name = area.owner?.name ?? text.common.nobody;

  return isUnseen(area) ? `${name}, ${text.owners.notSeen}` : name;
}
