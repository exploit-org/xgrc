import { useMemo } from 'preact/hooks';
import { prefetch } from '../service/application.ts';
import { itemPath } from './path.ts';
import type { Schema } from './schema.ts';

/** One stable function for each row that loads the details of its record. */
export function useAhead<T>(collection: string, schema: Schema<T>): (id: string) => () => void {
  return useMemo(() => {
    const known = new Map<string, () => void>();

    return (id: string) => {
      const ahead = known.get(id) ?? (() => prefetch(itemPath(collection, id), schema));

      known.set(id, ahead);

      return ahead;
    };
  }, [collection, schema]);
}
