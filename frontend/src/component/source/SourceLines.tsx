import type { Source } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { isWithoutRules } from '../../util/problem.ts';
import { pathOf } from '../../util/route.ts';
import type { SquareColor } from '../../util/square.ts';
import { Line, Lines } from '../common/Lines.tsx';
import { agoOf, SourceName } from '../common/Names.tsx';
import { Reported } from '../common/Reported.tsx';
import { Mark } from '../common/Square.tsx';

/** Enough to know what kind of source it is. */
const FIRST_FACTS = 3;

export function isSilent({ silent, state }: Source): boolean {
  return silent && state === 'COUNTS';
}

function colorOf(source: Source): SquareColor {
  if (source.state === 'REMOVED') return 'empty';
  if (source.state !== 'COUNTS') return 'wait';
  if (isSilent(source)) return 'bad';
  if (source.gaps.length > 0) return 'wait';

  return source.lastObservedAt ? 'ok' : 'none';
}

/** When it was read last, or what is still in the way. */
function endOf(source: Source): string {
  const words = text.sources;

  if (source.rules === 'UNUSABLE' || source.gaps.some(({ problem }) => problem === 'RULES_UNUSABLE')) return words.rulesBad;
  if (isWithoutRules(source) || (source.rules === 'WAITING' && !source.lastObservedAt)) return words.rulesWait;
  if (!source.lastObservedAt) return words.never;
  if (source.state !== 'COUNTS') return words.states[source.state];

  const ago = agoOf(source.lastObservedAt);

  if (isSilent(source)) return words.silentFor(ago);

  return source.gaps.length > 0 ? words.incomplete(ago) : ago;
}

/** All sources, each with the page of its application if it has one. */
export function SourceLines({ sources }: { readonly sources: readonly Source[] }) {
  const words = text.sources;

  return (
    <Lines label={words.title}>
      {sources.map((source) => (
        <Line
          key={source.id}
          name={`source/${source.id}`}
          faded={source.state === 'REMOVED'}
          to={source.application ? pathOf('applications', { id: source.kind }) : undefined}
          start={<Mark color={colorOf(source)} />}
          title={
            <>
              <SourceName kindName={source.kindName} id={source.id} /> <Reported by={source.application} />
            </>
          }
          detail={source.sees.length > 0 && words.sees(source.sees.slice(0, FIRST_FACTS), source.sees.length - FIRST_FACTS)}
          end={endOf(source)}
        />
      ))}
    </Lines>
  );
}

/** The sources of one application. They all see the same kinds of things. */
export function Installations({ sources }: { readonly sources: readonly Source[] }) {
  const words = text.applications;

  return (
    <Lines label={words.installations}>
      {sources.map((source) => (
        <Line
          key={source.id}
          name={`source/${source.id}`}
          faded={source.state === 'REMOVED'}
          start={<Mark color={colorOf(source)} />}
          title={source.id}
          detail={source.lastObservedAt && words.assets(source.assetCount)}
          end={endOf(source)}
        />
      ))}
    </Lines>
  );
}
