import type { AssetDetail } from '../../model/api.gen.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { Line, Lines } from '../common/Lines.tsx';
import { Ago } from '../common/Names.tsx';
import { Mark } from '../common/Square.tsx';

export function SeenBy({ sources }: { readonly sources: AssetDetail['seenBy'] }) {
  const office = useOffice();

  return (
    <Lines label={text.assets.asset.seenBy}>
      {sources.map(({ sourceId, kind, sees, silent, lastSeenAt }) => (
        <Line
          key={sourceId}
          name={`source/${sourceId}`}
          to={office ? pathOf('sources') : undefined}
          start={<Mark color={silent ? 'bad' : 'ok'} />}
          title={
            <>
              {text.assets.sourceNames[kind] ?? kind} <span class="dim">{sourceId}</span>
            </>
          }
          detail={sees.join(', ')}
          end={<Ago value={lastSeenAt} />}
        />
      ))}
    </Lines>
  );
}
