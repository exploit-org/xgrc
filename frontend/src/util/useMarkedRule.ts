import type { RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

const MARKED = '[data-marked]';

/** Brings the rule of a followed reference into view. */
export function useMarkedRule(rule: string): RefObject<HTMLDivElement | null> {
  const rules = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (rule) rules.current?.querySelector(MARKED)?.scrollIntoView({ block: 'center' });
  }, [rule]);

  return rules;
}
