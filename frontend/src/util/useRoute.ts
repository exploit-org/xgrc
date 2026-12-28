import { useLayoutEffect, useMemo, useState } from 'preact/hooks';
import type { Router } from '../service/Router.ts';
import { parseRoute, redirectOf } from './route.ts';

export function useRoute(router: Router) {
  const [location, setLocation] = useState(() => {
    const target = redirectOf(router.location());

    if (target) router.replace(target);

    return router.location();
  });

  // Before the first picture, so that not even a very fast click is lost.
  useLayoutEffect(() => router.subscribe(() => setLocation(router.location())), [router]);

  return useMemo(() => parseRoute(location), [location]);
}
