import { useEffect, useState } from 'preact/hooks';
import { WIDE } from '../service/pages.ts';

/** Whether a page and a short look next to it fit on the screen. */
export function useWide(): boolean {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);

  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const update = () => setWide(query.matches);

    query.addEventListener('change', update);

    return () => query.removeEventListener('change', update);
  }, []);

  return wide;
}
