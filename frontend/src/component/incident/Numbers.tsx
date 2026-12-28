import type { IncidentNumbers } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { formatDuration } from '../../util/moment.ts';
import { Folding } from '../common/Folding.tsx';

const NOTHING = '–';

/** How fast the company is, as numbers that anybody can recount in the list. Closed, because the work comes first. */
export function Numbers({ numbers: { closed, measures } }: { readonly numbers: IncidentNumbers }) {
  const words = text.incidents.numbers;
  const levels = measures[0]?.levels ?? [];
  const shown = (minutes: number | null) => (minutes === null ? NOTHING : formatDuration(minutes));

  return (
    <Folding title={words.title} summary={<span class="dim">{words.closed(closed)}</span>}>
      {() => (
        <div class="table-frame">
          <table class="numbers">
            <thead>
              <tr>
                <th scope="col">{words.measure}</th>
                <th scope="col">{words.median}</th>
                <th scope="col">{words.longest}</th>
                <th scope="col">{words.counted}</th>
                {levels.map(({ severity: { id, name } }) => (
                  <th key={id} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {measures.map(({ kind, count, medianMinutes, longestMinutes, levels: own }) => (
                <tr key={kind}>
                  <th scope="row">{words.kinds[kind]}</th>
                  <td>{shown(medianMinutes)}</td>
                  <td>{shown(longestMinutes)}</td>
                  <td>{words.of(count, closed)}</td>
                  {own.map(({ severity: { id }, count: inLevel }) => (
                    <td key={id}>{inLevel}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Folding>
  );
}
