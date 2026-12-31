import { useState } from 'preact/hooks';
import { RequestFailure } from '../../model/failure.ts';
import type { ProposalDecisionInput, ProposalView } from '../../model/api.gen.ts';
import { answerProposals, takeBack } from '../../service/proposals.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { waitsFor } from '../../util/confirmers.ts';
import { explainFailure } from '../../util/failure.ts';
import { isQuestion } from '../../util/proposal.ts';
import { useAction } from '../../util/useAction.ts';
import { AreaField } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

type AnswerProps = {
  readonly proposal: ProposalView;
  /** All changes have been on the screen. Before that nobody can say yes. */
  readonly seen: boolean;
  /** False for the moment in which a part of the changes is still on its way. */
  readonly loaded: boolean;
};

/** Yes, no, or take it back. Whoever can do nothing reads who can. */
export function Answer({ proposal, seen, loaded }: AnswerProps) {
  const words = text.approvals;
  const { id, author, mine, mayConfirm, ownOnly, outdated, confirmers, missingRole } = proposal;
  const [open, setOpen] = useState<'refuse' | 'own' | null>(null);
  const action = useAction();
  const answer = useAnswer(id);
  const close = () => setOpen(null);

  if (open === 'refuse') return <Reason label={words.refuseWhy} hint={words.refuseHint(author)} action={words.refuse} onReason={(comment) => answer({ confirmed: false, comment, ownReason: null })} onClose={close} />;
  if (open === 'own') return <Reason label={words.ownWhy} hint={words.ownHint} action={words.confirm} onReason={(ownReason) => answer({ confirmed: true, comment: null, ownReason })} onClose={close} />;

  const withdraw = () =>
    action.run(async () => {
      await takeBack(id);
      say(words.tookBack);
    });

  return (
    <>
      {outdated && (
        <p class="open-question">
          {words.outdated} {mine && words.outdatedMine}
        </p>
      )}
      <div class="buttons">
        {mayConfirm && !outdated && (
          <button type="button" class={ownOnly ? 'button' : 'button button-main'} disabled={!seen || !loaded || action.busy} onClick={() => (ownOnly ? setOpen('own') : void action.run(() => answer({ confirmed: true, comment: null, ownReason: null })))}>
            {ownOnly ? words.ownConfirm : words.confirm}
          </button>
        )}
        {mayConfirm && !mine && (
          <button type="button" class="button" disabled={action.busy} onClick={() => setOpen('refuse')}>
            {words.refuse}
          </button>
        )}
        {mine && (
          <button type="button" class="button" disabled={action.busy} onClick={() => void withdraw()}>
            {words.takeBack}
          </button>
        )}
        {!mayConfirm && !outdated && <span class="dim">{waitsFor(confirmers, missingRole)}</span>}
        {mayConfirm && !outdated && !seen && <span class="dim">{isQuestion(proposal) ? words.seeDetailsFirst : words.seeAllFirst}</span>}
      </div>
      <FormFailure failure={action.failure} />
    </>
  );
}

/** Sends one answer. When the server refuses it, the person reads why at this card. */
function useAnswer(id: string): (decision: Omit<ProposalDecisionInput, 'id'>) => Promise<void> {
  const words = text.approvals;

  return async (decision) => {
    const [failed] = await answerProposals([{ id, ...decision }]);

    if (failed) throw new RequestFailure('rejected', explainFailure(failed.code ?? '', failed.details));

    say(decision.confirmed ? words.confirmed : words.refused);
  };
}

type ReasonProps = { readonly label: string; readonly hint: string; readonly action: string; onReason(reason: string): Promise<unknown>; onClose(): void };

function Reason({ label, hint, action, onReason, onClose }: ReasonProps) {
  return (
    <InlineForm initial="" action={action} check={(reason) => (reason.trim() === '' ? text.problem.required : undefined)} onSave={(reason) => onReason(reason.trim())} onClose={onClose}>
      {(reason, set, problem) => <AreaField label={label} hint={hint} value={reason} problem={problem} onChange={set} />}
    </InlineForm>
  );
}
