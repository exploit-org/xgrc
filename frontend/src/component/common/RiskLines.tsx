import type { LinkedRisk } from '../../model/api.gen.ts';
import { useOffice } from '../../service/user.ts';
import { pathOf } from '../../util/route.ts';
import { Icon } from './Icon.tsx';
import { Line, Lines } from './Lines.tsx';

export function RiskLines({ risks, label }: { readonly risks: readonly LinkedRisk[]; readonly label: string }) {
  const office = useOffice();

  return (
    <Lines label={label}>
      {risks.map(({ id, title, now, aboveLimit }) => (
        <Line key={id} name={`risk/${id}`} to={office ? pathOf('risks', { id }) : undefined} start={<Icon name="risk" />} title={title} end={aboveLimit ? <b>{now}</b> : now} />
      ))}
    </Lines>
  );
}
