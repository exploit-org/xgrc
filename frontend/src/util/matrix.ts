import type { Method } from '../model/api.gen.ts';

export type Levels = Pick<Method, 'likelihoods' | 'impacts' | 'levels' | 'matrix' | 'acceptable'>;
type Axis = 'likelihoods' | 'impacts' | 'levels';

export const FEWEST = 2;
export const MOST = 5;

/** Another number of names on one side of the table. New cells copy their neighbor, so nothing gets a level by chance. */
export function resize(levels: Levels, axis: Axis, size: number): Levels {
  const names = fit(levels[axis], size, () => '');

  if (axis === 'likelihoods') return { ...levels, likelihoods: names, matrix: fit(levels.matrix, size, (last) => last ?? []) };
  if (axis === 'impacts') return { ...levels, impacts: names, matrix: levels.matrix.map((row) => fit(row, size, (last) => last ?? 0)) };

  const highest = size - 1;

  return { ...levels, levels: names, matrix: levels.matrix.map((row) => row.map((level) => Math.min(level, highest))), acceptable: Math.min(levels.acceptable, highest - 1) };
}

export function rename(levels: Levels, axis: Axis, index: number, name: string): Levels {
  return { ...levels, [axis]: levels[axis].map((item, position) => (position === index ? name : item)) };
}

export function setCell(levels: Levels, likelihood: number, impact: number, level: number): Levels {
  return { ...levels, matrix: levels.matrix.map((row, rowIndex) => (rowIndex === likelihood ? row.map((item, index) => (index === impact ? level : item)) : row)) };
}

function fit<T>(items: readonly T[], size: number, next: (last: T | undefined) => T): readonly T[] {
  const result = items.slice(0, size);

  while (result.length < size) result.push(next(result.at(-1)));

  return result;
}
