import type { Framework } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay } from '../../util/time.ts';
import { Line, Lines } from '../common/Lines.tsx';
import { Mark, CountSquares } from '../common/Square.tsx';

export function FrameworkLines({ frameworks }: { readonly frameworks: readonly Framework[] }) {
  const words = text.frameworks;

  if (frameworks.length === 0) return <p class="empty">{words.empty}</p>;

  return (
    <Lines label={words.title} class="lines frameworks">
      {frameworks.map((item) => (
        <Line
          key={item.id}
          name={`framework/${item.id}`}
          to={pathOf('frameworks', { id: item.id })}
          start={<Mark color={colorOf(item)} />}
          title={
            <>
              {item.name} <span class="dim">{item.version}</span>
            </>
          }
          detail={item.counts && <CountSquares counts={item.counts} />}
          end={
            <>
              <span>{item.gaps ? words.gaps(item.gaps, item.requirements) : words.noGaps}</span>
              {item.periodTo && <span class="framework-period">{words.until(formatDay(item.periodTo))}</span>}
            </>
          }
        />
      ))}
    </Lines>
  );
}

function colorOf({ counts, waiting }: Framework) {
  if (waiting) return 'wait';
  if (!counts) return 'empty';
  if (counts.fails > 0) return 'bad';

  return counts.stale + counts.unknown > 0 ? 'none' : 'ok';
}
