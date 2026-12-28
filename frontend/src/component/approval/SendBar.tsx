import type { TargetedSubmitEvent } from 'preact';
import { text } from '../../text/text.ts';
import { useAction } from '../../util/useAction.ts';
import { FormFailure } from '../form/Form.tsx';
import { useWhy } from '../form/useWhy.tsx';

type SendBarProps = {
  /** No other field says why, and a second person will ask. */
  readonly asksWhy?: boolean;
  onSend(reason: string | null): Promise<unknown>;
  onReset(): void;
};

/** Changes that only the author sees until they are sent. */
export function SendBar({ asksWhy = false, onSend, onReset }: SendBarProps) {
  const words = text.approvals;
  const action = useAction();
  const why = useWhy(asksWhy);

  function send(event: TargetedSubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (why.isMissing()) return;

    void action.run(async () => {
      if (await why.send(onSend)) onReset();
    });
  }

  return (
    <form class="chosen-bar" noValidate onSubmit={send}>
      <span role="status">{words.unsent}</span>
      {why.field}
      <button type="submit" class="button button-main" disabled={action.busy}>
        {words.send}
      </button>
      <button type="button" class="link quiet" disabled={action.busy} onClick={onReset}>
        {text.common.undo}
      </button>
      <FormFailure failure={action.failure} />
    </form>
  );
}
