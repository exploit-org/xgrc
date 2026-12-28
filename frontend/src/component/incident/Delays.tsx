import type { IncidentDetail } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { formatLocal } from '../../util/moment.ts';
import { Line, Lines } from '../common/Lines.tsx';
import { Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';

/** What was late, also after somebody has done it. The status of a control only says what is wrong now. */
export function Delays({ delays }: Pick<IncidentDetail, 'delays'>) {
  const words = text.incident;

  if (delays.length === 0) return null;

  return (
    <Section title={words.delays} count={delays.length}>
      <Lines label={words.delays}>
        {delays.map(({ kind, name, dueAt, doneAt }) => (
          <Line
            key={`${kind}/${name}/${dueAt}`}
            name={`delay/${kind}/${name}/${dueAt}`}
            start={<Mark color={doneAt ? 'none' : 'bad'} />}
            title={name ?? words.delayKinds[kind]}
            detail={[name && words.delayKinds[kind], words.wasDue(formatLocal(dueAt))].filter(Boolean).join(', ')}
            end={doneAt ? words.doneLate(formatLocal(doneAt)) : <span class="problem">{words.stillOpen}</span>}
          />
        ))}
      </Lines>
    </Section>
  );
}
