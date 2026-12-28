import type { ComponentChildren, TargetedClipboardEvent, TargetedKeyboardEvent } from 'preact';
import { EMPTY_PLACE_PATTERN } from '../../../constant/register.ts';

export type SentenceKey = TargetedKeyboardEvent<HTMLTextAreaElement>;

type SentenceProps = {
  /** Finds the sentence again to put the cursor into it. */
  readonly place: string;
  readonly label: string;
  readonly value: string;
  readonly placeholder?: string;
  readonly class?: string;
  onChange(value: string): void;
  onKey?(event: SentenceKey): void;
  onPaste?(event: TargetedClipboardEvent<HTMLTextAreaElement>): void;
};

/**
 * A sentence of the policy that a person can type into. It looks like the finished text. The same words lie below the
 * field, so it is as high as its text, and the empty places have a color.
 */
export function Sentence({ place, label, value, placeholder, class: name = '', onChange, onKey, onPaste }: SentenceProps) {
  return (
    <span class={`writable ${name}`}>
      <span class="writable-ground" aria-hidden="true">
        {marked(value || placeholder || ' ')}{' '}
      </span>
      <textarea rows={1} data-place={place} aria-label={label} placeholder={placeholder} value={value} spellcheck onInput={(event) => onChange(event.currentTarget.value.replaceAll('\n', ' '))} onKeyDown={onKey} onPaste={onPaste} />
    </span>
  );
}

function marked(value: string): ComponentChildren {
  const parts: ComponentChildren[] = [];
  let end = 0;

  for (const match of value.matchAll(EMPTY_PLACE_PATTERN)) {
    parts.push(value.slice(end, match.index), <mark key={match.index}>{match[0]}</mark>);
    end = match.index + match[0].length;
  }

  return [...parts, value.slice(end)];
}
