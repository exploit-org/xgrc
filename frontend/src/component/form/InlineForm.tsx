import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { text } from '../../text/text.ts';
import { useAction } from '../../util/useAction.ts';
import { BusyLabel } from '../common/BusyLabel.tsx';
import { FormFailure } from './Form.tsx';
import { useWhy } from './useWhy.tsx';

const FIRST_FIELD = 'input:not([type=file]), textarea, select';

type InlineFormProps<T> = {
  readonly initial: T;
  readonly action?: string;
  readonly cancel?: string;
  /** For something that nobody should do by the way. */
  readonly quiet?: boolean;
  /** What is still missing. The person sees it after the first try. */
  check?(value: T): string | undefined;
  /**
   * Whether this value makes protection weaker, so a second person will ask why. When only the server knows it, the
   * question appears after the first try.
   */
  needsReason?(value: T): boolean;
  /** @param reason why, or null for a change that needs none */
  onSave(value: T, reason: string | null): Promise<unknown>;
  /** Without it the form is a part of the page that always stays, so it has no way to cancel. */
  onClose?(): void;
  readonly children: (value: T, set: (value: T) => void, problem: string | undefined) => ComponentChildren;
};

/** A few fields in the place of the value that they change. */
export function InlineForm<T>({ initial, action, cancel, quiet = false, check, needsReason, onSave, onClose, children }: InlineFormProps<T>) {
  const element = useRef<HTMLFormElement>(null);
  const [value, setValue] = useState(initial);
  const [tried, setTried] = useState(false);
  const { busy, failure, run } = useAction();
  const problem = check?.(value);
  const why = useWhy(needsReason?.(value));

  useEffect(() => {
    if (!onClose) return;

    element.current?.scrollIntoView({ block: 'nearest' });

    if (window.matchMedia('(pointer: fine)').matches) element.current?.querySelector<HTMLElement>(FIRST_FIELD)?.focus({ preventScroll: true });
  }, []);

  function submit() {
    setTried(true);

    if (why.isMissing() || problem !== undefined) return;

    void run(async () => {
      if (await why.send((reason) => onSave(value, reason))) onClose?.();
    });
  }

  return (
    <form
      ref={element}
      class="form inline-form"
      noValidate
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose?.();
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) event.currentTarget.requestSubmit();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {children(value, setValue, tried ? problem : undefined)}
      {why.field}
      <FormFailure failure={failure} />
      <div class="foot">
        <button type="submit" class={quiet ? 'button' : 'button button-main'} disabled={busy}>
          <BusyLabel busy={busy} idle={action ?? text.common.save} active={text.common.saving} />
        </button>
        {onClose && (
          <button type="button" class="button" onClick={onClose}>
            {cancel ?? text.common.cancel}
          </button>
        )}
      </div>
    </form>
  );
}
