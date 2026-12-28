import { API } from '../../constant/api.ts';
import { systemDetail, type SystemSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { useAhead } from '../../util/useAhead.ts';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { CountSquares } from '../common/Square.tsx';

export function SystemLines({ systems }: { readonly systems: readonly SystemSummary[] }) {
  const ahead = useAhead(API.systems, systemDetail);

  if (systems.length === 0) return <p class="empty">{text.common.empty}</p>;

  return (
    <Lines label={text.nav.systems} shift={systems.map(({ id }) => id).join()}>
      {systems.map(({ id, name, purpose, controls, data }) => (
        <Line key={id} name={`system/${id}`} to={pathOf('systems', { id })} ahead={ahead(id)} start={<Icon name="assets" />} title={name} detail={purpose ?? data.map((kind) => kind.name).join(', ')} end={<CountSquares counts={controls} />} />
      ))}
    </Lines>
  );
}
