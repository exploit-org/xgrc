import { useEffect, useState } from 'preact/hooks';
import { guideFile, type GuideName } from '../constant/guides.ts';
import type { RequestFailure } from '../model/failure.ts';
import type { ResourceState } from '../model/resource.ts';
import { api, cache } from '../service/application.ts';
import { toFailure } from './failure.ts';

/** The text of a guide. It changes only with the server, so one read is enough. */
export function useGuide(name: GuideName): ResourceState<string> {
  const path = guideFile(name);
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState<RequestFailure | null>(null);

  useEffect(() => {
    if (cache.get<string>(path) !== null) return;

    const controller = new AbortController();

    setFailure(null);
    api
      .download(path, controller.signal)
      .then((file) => file.text())
      .then((source) => {
        cache.set(path, source);
        setFailure(null);
        setAttempt((value) => value + 1);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setFailure(toFailure(cause));
      });

    return () => controller.abort();
  }, [path, attempt]);

  return { data: cache.get<string>(path), failure, slow: false, reload: () => setAttempt((value) => value + 1) };
}
