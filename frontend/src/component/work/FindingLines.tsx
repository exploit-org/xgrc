import type { Finding } from '../../model/api.gen.ts';
import type { ComponentChildren } from 'preact';
import { text } from '../../text/text.ts';
import { accountsIn } from '../../util/location.ts';
import { shortName } from '../../util/name.ts';
import { pathOf } from '../../util/route.ts';
import type { SquareColor } from '../../util/square.ts';
import { formatNearDay } from '../../util/time.ts';
import { useLeaving } from '../../util/useLeaving.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Mark } from '../common/Square.tsx';

const COLORS: Readonly<Record<Finding['state'], SquareColor>> = { OPEN: 'bad', CHECKING: 'wait', PROPOSED: 'bad', EXCEPTION: 'empty', FIXED: 'ok' };

type FindingLinesProps = {
  readonly findings: readonly Finding[];
  readonly label: string;
  /** All of them, when the server has sent only the first ones. */
  readonly total?: number;
  /** Nobody needs their own picture in a list of their own work. */
  readonly own?: boolean;
};

export function FindingLines({ findings, label, total = findings.length, own = false }: FindingLinesProps) {
  const { shown, more } = useFold(findings);
  const accountOf = accountsIn(findings.map(({ location }) => location));
  const present = useLeaving(shown, ({ id }) => id);
  const end = (finding: Finding): ComponentChildren => {
    if (finding.state === 'CHECKING') return text.finding.checking;
    if (finding.state === 'PROPOSED' && own) return text.finding.proposed;

    const day = formatNearDay(finding.dueBy, Date.now());

    return (
      <>
        <span>{finding.state === 'EXCEPTION' ? text.home.until(day) : `${text.severity[finding.severity]}, ${day}`}</span>
        {!own && <OwnerPicture owner={finding.owner} asked={false} />}
      </>
    );
  };

  return (
    <>
      <Lines label={label} shift={present.map(({ item }) => item.id).join()}>
        {present.map(({ item: finding, leaving }) => (
          <Line
            key={finding.id}
            name={`finding/${finding.id}`}
            to={pathOf('findings', { id: finding.id })}
            leaving={leaving}
            faded={finding.state === 'EXCEPTION'}
            start={<Mark color={COLORS[finding.state]} />}
            title={finding.action}
            detail={[shortName(finding.subject), finding.systemName, accountOf(finding.location)].filter(Boolean).join(', ')}
            end={end(finding)}
          />
        ))}
      </Lines>
      {more}
      {!more && total > findings.length && <p class="dim">{text.common.more(total - findings.length)}</p>}
    </>
  );
}
