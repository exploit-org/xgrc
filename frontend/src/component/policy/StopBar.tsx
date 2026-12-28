import { useEffect, useRef, useState } from 'preact/hooks';
import { POLL_EVERY_MS } from '../../constant/api.ts';
import type { PolicyApproval } from '../../model/api.gen.ts';
import { cache } from '../../service/application.ts';
import { removeApproval } from '../../service/policies.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { useAction } from '../../util/useAction.ts';
import { usePolicyApprovals } from '../../util/usePolicyApprovals.ts';
import { FormFailure } from '../form/Form.tsx';

const TICK_MS = 250;
const titlesOf = ({ policies }: PolicyApproval) => policies.map(({ title }) => title);

/** For half a minute an approval has changed nothing. The bar stays on every page until it is over or stopped. */
export function StopBar() {
  const { running, failed, reload } = usePolicyApprovals();
  const [stopped, setStopped] = useState<readonly string[]>([]);
  const before = useRef<readonly PolicyApproval[]>([]);
  const shown = running.filter(({ id }) => !stopped.includes(id));

  // The server publishes. Whatever is no longer in its list, and was not stopped here, is in effect now.
  useEffect(() => {
    const finished = before.current.filter(({ id }) => ![...running, ...failed].some((approval) => approval.id === id) && !stopped.includes(id));

    before.current = running;

    if (finished.length === 0) return;

    say(text.policyApproval.inEffect(finished.flatMap(titlesOf)));
    cache.changed();
  }, [running.map(({ id }) => id).join()]);

  if (shown.length === 0) return null;

  return (
    <aside class="stop-bar" aria-label={text.policies.groups.approved}>
      <span class="visually-hidden" role="status">
        {text.policies.groups.approved}: {shown.flatMap(titlesOf).join(', ')}
      </span>
      {shown.map((approval) => (
        <Running key={approval.id} approval={approval} onOver={reload} onStopped={() => setStopped([...stopped, approval.id])} />
      ))}
    </aside>
  );
}

type RunningProps = { readonly approval: PolicyApproval; onOver(): void; onStopped(): void };

function Running({ approval, onOver, onStopped }: RunningProps) {
  const words = text.policyApproval;
  const action = useAction();
  const left = useSecondsLeft(approval, onOver);
  const stop = () =>
    action.run(async () => {
      await removeApproval(approval.id);
      onStopped();
      say(words.stopped);
    });

  return (
    <div class="stop-line">
      <span>
        {words.takesEffect(titlesOf(approval))} <b role="timer">{left}</b> {words.seconds}
      </span>
      <button type="button" class="button small" disabled={action.busy || left === 0} onClick={() => void stop()}>
        {words.stop}
      </button>
      <FormFailure failure={action.failure} />
    </div>
  );
}

/** Counts down from the number of the server, because the clock of this computer can be wrong. */
function useSecondsLeft(approval: PolicyApproval, onOver: () => void): number {
  const [now, setNow] = useState(() => performance.now());
  const end = useRef({ approval, at: performance.now() + approval.secondsLeft * 1000 });

  if (end.current.approval !== approval) end.current = { approval, at: performance.now() + approval.secondsLeft * 1000 };

  const left = Math.max(0, Math.ceil((end.current.at - now) / 1000));

  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), TICK_MS);

    return () => clearInterval(timer);
  }, []);

  // The server needs a moment to publish it.
  useEffect(() => {
    if (left > 0) return;

    onOver();

    const timer = setInterval(onOver, POLL_EVERY_MS);

    return () => clearInterval(timer);
  }, [left === 0]);

  return left;
}
