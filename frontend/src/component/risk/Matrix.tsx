import { text } from '../../text/text.ts';
import type { Levels } from '../../util/matrix.ts';

type MatrixProps = {
  readonly levels: Levels;
  /** Only while somebody changes the levels. */
  onCell?(likelihood: number, impact: number, level: number): void;
};

/** How likely and how bad together give a level. The words stand in every cell, so the colors only help. */
export function Matrix({ levels: { likelihoods, impacts, levels, matrix, acceptable }, onCell }: MatrixProps) {
  const words = text.method;
  const toneOf = (level: number) => (level > acceptable ? 'above' : level === acceptable ? 'edge' : 'calm');

  return (
    <div class="matrix-frame">
      <table class="matrix">
        <caption class="visually-hidden">{words.axis}</caption>
        <thead>
          <tr>
            <td />
            {impacts.map((name, index) => (
              <th key={index} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {likelihoods.map((name, likelihood) => (
            <tr key={likelihood}>
              <th scope="row">{name}</th>
              {impacts.map((impactName, impact) => {
                const level = matrix[likelihood]?.[impact] ?? 0;

                return (
                  <td key={impact} data-tone={toneOf(level)}>
                    {onCell ? (
                      <select aria-label={`${name}, ${impactName}`} value={level} onChange={(event) => onCell(likelihood, impact, Number(event.currentTarget.value))}>
                        {levels.map((option, index) => (
                          <option key={index} value={index}>
                            {option}
                          </option>
                        ))}
                      </select>
                    ) : (
                      levels[level]
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
