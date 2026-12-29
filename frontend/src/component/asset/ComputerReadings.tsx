import type { ComputerReading, ReadComputer } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { problemsOf, PROBLEM_CONTROLS } from '../../util/computer.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from '../common/Link.tsx';
import { Ago } from '../common/Names.tsx';

/** What each tool says about a laptop. A value that it does not tell is left out, because nobody can repair that here. */
export function ComputerReadings({ read }: { readonly read: ReadComputer }) {
  return (
    <>
      {read.readings.map((reading) => (
        <Reading key={reading.sourceId} read={read} reading={reading} />
      ))}
    </>
  );
}

function Reading({ read, reading }: { readonly read: ReadComputer; readonly reading: ComputerReading }) {
  const words = text.assets.computers;
  const problems = problemsOf({ id: read.id, record: null, read: { ...read, readings: [reading] } });

  return (
    <span class="line-detail">
      {words.seen(reading.tool, reading.osVersion)}, {reading.lastContactAt ? <>{words.lastContact} <Ago value={reading.lastContactAt} /></> : words.noContact}
      {problems.map((problem) => (
        <span key={problem} class="problem">
          {', '}
          <Link to={pathOf('controls', { id: PROBLEM_CONTROLS[problem] })}>{words.checks[problem]}</Link>
        </span>
      ))}
    </span>
  );
}
