import type { Sprite } from '../model/sprite.ts';

export type SpritePath = { readonly color: string; readonly path: string };

/** One path per color, with equal neighbors joined, so a sprite stays small in the DOM. */
export function traceSprite({ rows, ink }: Sprite): readonly SpritePath[] {
  const paths = new Map<string, string>();

  rows.forEach((row, line) => {
    for (const run of row.matchAll(/([^.])\1*/g)) {
      const name = run[1]!;
      const width = run[0].length;

      paths.set(name, `${paths.get(name) ?? ''}M${run.index} ${line}h${width}v1h-${width}z`);
    }
  });

  return [...paths].map(([name, path]) => ({ color: ink[name] ?? 'currentColor', path }));
}
