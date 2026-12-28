import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

const BORDERS = 2;

/** A field grows with its text. New browsers do it in CSS, and the others need the measured height. */
export function useGrowing(value: string): RefObject<HTMLTextAreaElement | null> {
  const field = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    if (!field.current || CSS.supports('field-sizing', 'content')) return;

    field.current.style.height = 'auto';
    field.current.style.height = `${field.current.scrollHeight + BORDERS}px`;
  }, [value]);

  return field;
}
