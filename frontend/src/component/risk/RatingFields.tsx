import type { Method } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { rankOf, type Rating } from '../../util/rating.ts';
import { Options } from '../form/Fields.tsx';

type RatingFieldsProps = {
  readonly method: Method;
  readonly value: Rating;
  readonly problem?: string;
  /** Asks about the time when all protections work. */
  readonly later?: boolean;
  onChange(value: Rating): void;
};

/** Two questions in the words of the company, and at once what they give. */
export function RatingFields({ method, value, problem, later = false, onChange }: RatingFieldsProps) {
  const words = text.newRisk;
  const rank = rankOf(method, value);
  const options = (names: readonly string[]) => names.map((name, index) => [index, name] as const);

  return (
    <>
      <Options label={later ? words.likelihoodLater : words.likelihood} value={value.likelihood} options={options(method.likelihoods)} problem={value.likelihood === null ? problem : undefined} onChange={(likelihood) => onChange({ ...value, likelihood })} />
      <Options label={later ? words.impactLater : words.impact} value={value.impact} options={options(method.impacts)} problem={value.impact === null ? problem : undefined} onChange={(impact) => onChange({ ...value, impact })} />
      {rank !== null && (
        <p role="status">
          <b>{words.result(method.levels[rank] ?? '')}.</b> {rank > method.acceptable ? words.aboveLimit : words.belowLimit}
        </p>
      )}
    </>
  );
}
