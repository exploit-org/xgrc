import { useMemo } from 'preact/hooks';
import { ICONS, LOGO, type IconName } from '../../constant/icons.ts';
import type { Sprite } from '../../model/sprite.ts';
import { traceSprite } from '../../util/sprite.ts';

export function Icon({ name }: { readonly name: IconName }) {
  return <Pixels sprite={ICONS[name]} className="icon" />;
}

export function Logo() {
  return <Pixels sprite={LOGO} className="logo-mark" />;
}

function Pixels({ sprite, className }: { readonly sprite: Sprite; readonly className: string }) {
  const paths = useMemo(() => traceSprite(sprite), [sprite]);

  return (
    <svg class={className} viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">
      {paths.map(({ color, path }) => (
        <path key={color} d={path} fill={color} />
      ))}
    </svg>
  );
}
