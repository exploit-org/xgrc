import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import { BINDERS, CLOUD, ENVELOPE, FLAG, MAILBOX, PLANT } from '../../constant/sprites.ts';
import type { Sprite } from '../../model/sprite.ts';
import { traceSprite } from '../../util/sprite.ts';

/** The first letter is on its way: a new installation waits for its first answer. */
export function ArrivalScene() {
  return (
    <svg class="scene scene-arrival" viewBox="0 0 140 24" shape-rendering="crispEdges" aria-hidden="true">
      <Drawing sprite={CLOUD} x={34} y={1} class="scene-cloud" />
      <Drawing sprite={PLANT} x={2} y={13} />
      <Drawing sprite={ENVELOPE} x={52} y={9} class="scene-letter" />
      <Drawing sprite={FLAG} x={128} y={3} class="scene-flag" />
      <Drawing sprite={MAILBOX} x={108} y={8} />
      <rect class="scene-ground" y="23" width="140" height="1" />
    </svg>
  );
}

/** A tidy shelf for a page where nothing is left to do. */
export function EmptyScene({ children }: { readonly children: ComponentChildren }) {
  return (
    <div class="empty-scene">
      <svg class="scene" viewBox="0 0 48 14" shape-rendering="crispEdges" aria-hidden="true">
        <Drawing sprite={BINDERS} x={2} y={2} />
        <Drawing sprite={PLANT} x={34} y={3} />
        <rect class="scene-ground" y="13" width="48" height="1" />
      </svg>
      <p>{children}</p>
    </div>
  );
}

type DrawingProps = { readonly sprite: Sprite; readonly x: number; readonly y: number; readonly class?: string };

function Drawing({ sprite, x, y, class: className }: DrawingProps) {
  const paths = useMemo(() => traceSprite(sprite), [sprite]);

  return (
    <g transform={`translate(${x} ${y})`}>
      <g class={className}>
        {paths.map(({ color, path }) => (
          <path key={color} d={path} fill={color} />
        ))}
      </g>
    </g>
  );
}
