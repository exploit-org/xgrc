import { useCallback, useRef, useState } from 'preact/hooks';
import { RequestFailure } from '../model/failure.ts';

export type Action = {
  readonly busy: boolean;
  readonly failure: RequestFailure | null;
  /** Runs one request at a time. The failure stays until the next run. */
  run(request: () => Promise<void>): Promise<void>;
};

export function useAction(): Action {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<RequestFailure | null>(null);
  const running = useRef(false);

  const run = useCallback(async (request: () => Promise<void>) => {
    if (running.current) return;

    running.current = true;
    setBusy(true);
    setFailure(null);

    try {
      await request();
    } catch (cause) {
      setFailure(cause instanceof RequestFailure ? cause : new RequestFailure('server', '', cause));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return { busy, failure, run };
}
