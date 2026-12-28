import type { ControlPlace } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { shortName } from '../../util/name.ts';
import { pathOf } from '../../util/route.ts';
import { byUrgency, COLOR_OF } from '../../util/square.ts';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Mark } from '../common/Square.tsx';

/** Every asset that a control protects. A broken one leads to the way to fix it. */
export function Places({ places, total }: { readonly places: readonly ControlPlace[]; /** The server sends only the first ones. */ readonly total: number }) {
  const { shown, more } = useFold(places.toSorted(byUrgency));

  return (
    <>
      <Lines label={text.control.places}>
        {shown.map(({ assetId, assetName, systemName, status, note, findingId }) => (
          <Line
            key={assetId}
            name={`place/${assetId}`}
            to={findingId ? pathOf('findings', { id: findingId }) : pathOf('assets', { id: assetId })}
            start={<Mark color={COLOR_OF[status]} />}
            title={shortName(assetName)}
            detail={note ?? systemName ?? text.assets.noSystem}
            end={text.status[status]}
          />
        ))}
      </Lines>
      {more}
      {!more && total > places.length && <p class="dim">{text.common.more(total - places.length)}</p>}
    </>
  );
}
