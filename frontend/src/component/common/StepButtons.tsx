import { text } from '../../text/text.ts';
import { Icon } from './Icon.tsx';

type StepButtonsProps = {
  /** What moves, for somebody who cannot see where the buttons stand. */
  readonly name: string;
  readonly first: boolean;
  readonly last: boolean;
  onMove(step: 1 | -1): void;
  /** Null when it has to stay. */
  readonly onRemove: (() => void) | null;
};

/** One step up, one step down, and away. */
export function StepButtons({ name, first, last, onMove, onRemove }: StepButtonsProps) {
  const words = text.common;

  return (
    <span class="step-buttons">
      <button type="button" class="icon-button" title={words.up} aria-label={`${words.up} ${name}`} disabled={first} onClick={() => onMove(-1)}>
        <Icon name="up" />
      </button>
      <button type="button" class="icon-button" title={words.down} aria-label={`${words.down} ${name}`} disabled={last} onClick={() => onMove(1)}>
        <Icon name="down" />
      </button>
      <button type="button" class="icon-button" title={words.remove} aria-label={`${words.remove} ${name}`} disabled={onRemove === null} onClick={() => onRemove?.()}>
        <Icon name="close" />
      </button>
    </span>
  );
}
