import { useCallback, useEffect, useState } from 'preact/hooks';
import { REFRESH_AFTER_MS, SLOW_AFTER_MS } from '../constant/api.ts';
import type { RequestFailure } from '../model/failure.ts';
import type { ResourceState } from '../model/resource.ts';
import { api, cache } from '../service/application.ts';
import { toFailure } from './failure.ts';
import type { Schema } from './schema.ts';

type Attempt = { readonly path: string; readonly failure: RequestFailure | null; readonly slow: boolean };

/** Reads an address and keeps it fresh. Without an address it reads nothing. */
export function useResource<T>(path: string | null, schema: Schema<T>): ResourceState<T> {
  const [revision, setRevision] = useState(0);
  const [attempt, setAttempt] = useState<Attempt>({ path: '', failure: null, slow: false });
  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (path === null) return;

    const controller = new AbortController();
    const update = (change: Partial<Attempt>) => setAttempt({ path, failure: null, slow: false, ...change });
    const slowTimer = setTimeout(() => update({ slow: true }), SLOW_AFTER_MS);

    api
      .read(path, schema, controller.signal)
      .then((value) => {
        cache.set(path, value);

        if (!controller.signal.aborted) update({});
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) update({ failure: toFailure(cause) });
      })
      .finally(() => clearTimeout(slowTimer));

    return () => {
      controller.abort();
      clearTimeout(slowTimer);
    };
  }, [path, schema, revision]);

  useEffect(() => cache.subscribe(path ?? '', reload), [path, reload]);
  useRefreshOnReturn(reload);

  const current = attempt.path === path ? attempt : { failure: null, slow: false };

  return { data: path === null ? null : cache.get<T>(path), failure: current.failure, slow: current.slow, reload };
}

/** A tab that was hidden for a while asks again when the person comes back. */
function useRefreshOnReturn(reload: () => void) {
  useEffect(() => {
    let hiddenAt = Date.now();

    const refresh = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (Date.now() - hiddenAt > REFRESH_AFTER_MS) reload();
    };

    document.addEventListener('visibilitychange', refresh);

    return () => document.removeEventListener('visibilitychange', refresh);
  }, [reload]);
}
