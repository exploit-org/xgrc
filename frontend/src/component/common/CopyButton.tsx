import type { ComponentChildren } from 'preact';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { copyText } from '../../util/clipboard.ts';

type CopyButtonProps = { readonly value: string; readonly children?: ComponentChildren; readonly class?: string; onCopied?(): void };

export function CopyButton({ value, children, class: className = 'button', onCopied }: CopyButtonProps) {
  async function copy() {
    const done = await copyText(value);

    say(done ? text.common.copied : text.common.copyFailed);

    if (done) onCopied?.();
  }

  return (
    <button type="button" class={className} onClick={() => void copy()}>
      {children ?? text.common.copy}
    </button>
  );
}
