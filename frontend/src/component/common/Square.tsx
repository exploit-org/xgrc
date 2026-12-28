import type { ComponentChildren } from 'preact';
import type { ControlCounts, ControlState, ProofStatus } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { COLOR_OF, squaresOf, type SquareColor } from '../../util/square.ts';
import { useStep } from '../../util/useStep.ts';

/** A square whose meaning stands next to it in words. */
export function Mark({ color, title }: { readonly color: SquareColor; readonly title?: string }) {
  return <i class="square" data-color={color} data-step={useStep(color)} title={title} aria-hidden="true" />;
}

/** A status with a word for a screen reader and for the mouse. */
export function Square({ status, label }: { readonly status: ProofStatus; readonly label?: string }) {
  const color = COLOR_OF[status];
  const word = label ?? text.status[status];

  return <i class="square" data-color={color} data-step={useStep(color)} role="img" aria-label={word} title={word} />;
}

export function State({ color, children }: { readonly color: SquareColor; readonly children: ComponentChildren }) {
  return (
    <span class="state">
      <Mark color={color} />
      <span>{children}</span>
    </span>
  );
}

type SquaresProps = { readonly controls: readonly ControlState[]; /** The numbers stand next to them in words. */ readonly silent?: boolean };

/** Everything that protects an asset in one line. */
export function Squares({ controls, silent = false }: SquaresProps) {
  if (controls.length === 0) return null;

  const count = (...wanted: readonly ProofStatus[]) => controls.filter(({ status }) => wanted.includes(status)).length;

  return (
    <span class="squares">
      {!silent && <span class="visually-hidden">{text.counts(count('PROVEN'), count('BROKEN'), count('STALE', 'UNKNOWN'))}</span>}
      {controls.map(({ controlId, title, status }) => (
        <Mark key={controlId} color={COLOR_OF[status]} title={`${title}: ${text.status[status]}`} />
      ))}
    </span>
  );
}

const MOST_SQUARES = 24;

/** The same for a system or the whole company. A large system shows only its share. */
export function CountSquares({ counts, most = MOST_SQUARES }: { readonly counts: ControlCounts; readonly most?: number }) {
  const squares = squaresOf(counts);
  const shown = squares.length <= most ? squares : squaresOf(shareOf(counts, squares.length, most));

  return (
    <span class="squares">
      <span class="visually-hidden">{text.counts(counts.works, counts.fails, counts.stale + counts.unknown)}</span>
      {shown.map((color, index) => (
        <Mark key={index} color={color} />
      ))}
    </span>
  );
}

/** Rounded up, so one broken control never disappears among many that work. */
function shareOf({ works, fails, stale, unknown, nothing }: ControlCounts, total: number, most: number): ControlCounts {
  const share = (count: number) => Math.ceil((count * most) / total);

  return { works: share(works), fails: share(fails), stale: share(stale), unknown: share(unknown), nothing: share(nothing) };
}
