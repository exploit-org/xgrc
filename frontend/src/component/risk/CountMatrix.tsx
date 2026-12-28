import type { Method, RiskSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';

type CountMatrixProps = {
  readonly method: Method;
  readonly risks: readonly RiskSummary[];
  /** The chosen cell, such as "2-1". */
  readonly value: string;
  onChange(cell: string): void;
};

export function cellOf({ level: { likelihood, impact } }: RiskSummary): string {
  return `${likelihood}-${impact}`;
}

/** How many risks stand in each cell. A click leaves only those, and a second one brings the others back. */
export function CountMatrix({ method: { likelihoods, impacts, levels, matrix, acceptable }, risks, value, onChange }: CountMatrixProps) {
  const words = text.method;
  const counts = Map.groupBy(risks, cellOf);
  const rows = likelihoods.map((name, likelihood) => ({ name, likelihood })).toReversed();

  return (
    <div class="matrix-frame">
      <table class="matrix count-matrix">
        <caption class="visually-hidden">{words.axis}</caption>
        <tbody>
          {rows.map(({ name, likelihood }) => (
            <tr key={likelihood}>
              <th scope="row">{name}</th>
              {impacts.map((impactName, impact) => {
                const cell = `${likelihood}-${impact}`;
                const level = matrix[likelihood]?.[impact] ?? 0;
                const count = counts.get(cell)?.length ?? 0;

                return (
                  <td key={impact} data-tone={level > acceptable ? 'above' : level === acceptable ? 'edge' : 'calm'}>
                    <button type="button" aria-pressed={value === cell} aria-label={`${name}, ${impactName}, ${levels[level]}: ${count}`} disabled={count === 0 && value !== cell} onClick={() => onChange(value === cell ? '' : cell)}>
                      {count > 0 ? count : ''}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <td />
            {impacts.map((name, index) => (
              <th key={index} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
