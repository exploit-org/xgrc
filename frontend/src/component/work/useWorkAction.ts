import { useState } from 'preact/hooks';
import type { WorkCall, WorkItem } from '../../model/api.gen.ts';
import { RequestFailure } from '../../model/failure.ts';
import { say } from '../../service/toast.ts';
import { perform, type Outcome } from '../../service/work.ts';
import { text } from '../../text/text.ts';
import { explainFailure } from '../../util/failure.ts';
import { useAction, type Action } from '../../util/useAction.ts';

export type WorkRun = Omit<Action, 'run'> & {
  /** Accounts that one click could not assign, each with the reason. */
  readonly notDone: readonly string[];
  run(): Promise<void>;
  /** A proposal of somebody else is not only confirmed. The author reads the reason. */
  refuse(comment: string): Promise<void>;
};

/** Does something from the list at once. The result is a short message, and a failure stays next to the button. */
export function useWorkAction({ title, action: { call } }: Pick<WorkItem, 'title' | 'action'>): WorkRun {
  const { busy, failure, run } = useAction();
  const [notDone, setNotDone] = useState<readonly string[]>([]);

  async function send(wanted: WorkCall, done: string) {
    const outcome = await perform(wanted);

    setNotDone(outcome.kind === 'SOME_FAILED' ? outcome.failed.map(({ code, details }) => explainFailure(code ?? '', details)) : []);
    announce(outcome, done);
  }

  return {
    busy,
    failure,
    notDone,
    run: () => run(async () => void (call && (await send(call, text.home.done(title))))),
    async refuse(comment) {
      if (call?.operation !== 'decideProposals') return;

      const decisions = call.body.decisions.map((decision) => ({ ...decision, confirmed: false, comment }));

      await send({ ...call, body: { decisions } }, text.approvals.refused);
    }
  };
}

function announce(outcome: Outcome, done: string) {
  if (outcome.kind === 'REFUSED') throw new RequestFailure('rejected', explainFailure(outcome.code, outcome.details));
  if (outcome.kind === 'DONE') say(done);
  if (outcome.kind === 'NOTHING_LEFT') say(text.home.nothingLeft);
}
