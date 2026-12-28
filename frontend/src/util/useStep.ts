import { useRef } from 'preact/hooks';

/** Names two equal animations in turn, because the browser starts one again only under another name. */
export function useStep(value: string): 'a' | 'b' | undefined {
  const seen = useRef({ value, changes: 0 });

  if (seen.current.value !== value) seen.current = { value, changes: seen.current.changes + 1 };
  if (seen.current.changes === 0) return undefined;

  return seen.current.changes % 2 === 0 ? 'b' : 'a';
}
