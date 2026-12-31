import { useState } from 'preact/hooks';
import type { DecisionResult, ProposalView } from '../../model/api.gen.ts';
import { answerProposals } from '../../service/proposals.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { explainFailure } from '../../util/failure.ts';
import { inOrder, mayBeChosen } from '../../util/proposal.ts';
import { useAction } from '../../util/useAction.ts';
import { BusyLabel } from '../common/BusyLabel.tsx';
import { Box } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ProposalCard } from './ProposalCard.tsx';
import { ProposalItems, useIsShown } from './ProposalItems.tsx';

const LEAST_TOGETHER = 2;

/** Everything that the person can answer. Small changes can be confirmed together, but never without looking at them. */
export function ProposalList({ proposals }: { readonly proposals: readonly ProposalView[] }) {
  const words = text.approvals;
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const [looking, setLooking] = useState(false);
  const [failed, setFailed] = useState<readonly DecisionResult[]>([]);
  const together = proposals.filter(mayBeChosen);
  const picked = together.filter(({ id }) => chosen.includes(id));
  const toggle = (id: string) => setChosen((before) => (before.includes(id) ? before.filter((item) => item !== id) : [...before, id]));
  const nameOf = ({ items }: ProposalView) => inOrder(items).map(({ name }) => name).join(', ');

  function finish(results: readonly DecisionResult[]) {
    setFailed(results);
    setChosen([]);
    setLooking(false);
  }

  if (looking && picked.length > 0) return <Together proposals={picked} onDone={finish} onClose={() => setLooking(false)} />;

  return (
    <>
      {failed.length > 0 && (
        <div class="problem" role="alert">
          {words.notAll(failed.length)}
          <ul class="bullets">
            {failed.map(({ id, code, details }) => {
              const proposal = proposals.find((item) => item.id === id);

              return (
                <li key={id}>
                  {proposal && `${nameOf(proposal)}: `}
                  {explainFailure(code ?? '', details)}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div class="proposals">
        {proposals.map((proposal) => (
          <ProposalCard
            key={proposal.id}
            proposal={proposal}
            choice={
              together.length >= LEAST_TOGETHER &&
              mayBeChosen(proposal) && (
                <label class="choose-one">
                  <span aria-hidden="true">{words.chooseShort}</span>
                  <input type="checkbox" checked={chosen.includes(proposal.id)} aria-label={words.choose(nameOf(proposal))} onChange={() => toggle(proposal.id)} />
                </label>
              )
            }
          />
        ))}
      </div>
      {picked.length >= LEAST_TOGETHER && (
        <div class="chosen-bar" role="status">
          <span>{words.chosen(picked.length)}</span>
          <button type="button" class="button button-main" onClick={() => setLooking(true)}>
            {words.lookTogether}
          </button>
          <button type="button" class="link quiet" onClick={() => setChosen([])}>
            {words.clear}
          </button>
        </div>
      )}
    </>
  );
}

type TogetherProps = { readonly proposals: readonly ProposalView[]; onDone(failed: readonly DecisionResult[]): void; onClose(): void };

/** Every chosen change once more, whole, and one yes for all of them. */
function Together({ proposals, onDone, onClose }: TogetherProps) {
  const words = text.approvals;
  const loaded = useIsShown(proposals.flatMap(({ items }) => items));
  const action = useAction();
  const confirm = () =>
    action.run(async () => {
      const failed = await answerProposals(proposals.map(({ id }) => ({ id, confirmed: true, comment: null, ownReason: null })));

      if (failed.length === 0) say(words.confirmed);

      onDone(failed);
    });

  return (
    <Box tone="ask">
      <h2>{words.batchTitle(proposals.length)}</h2>
      <ol class="together">
        {proposals.map(({ id, author, items }) => (
          <li key={id}>
            <ProposalItems items={items} />
            <span class="dim">{author}</span>
          </li>
        ))}
      </ol>
      <div class="buttons">
        <button type="button" class="button button-main" disabled={!loaded || action.busy} onClick={() => void confirm()}>
          <BusyLabel busy={action.busy} idle={words.confirmAll(proposals.length)} active={text.common.saving} />
        </button>
        <button type="button" class="button" disabled={action.busy} onClick={onClose}>
          {text.common.cancel}
        </button>
      </div>
      <FormFailure failure={action.failure} />
    </Box>
  );
}
