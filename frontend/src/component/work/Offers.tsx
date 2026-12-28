import { API } from '../../constant/api.ts';
import { myWork, type OwnershipProposal } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { useAction } from '../../util/useAction.ts';
import { Box } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';

/** Nobody looks after a system, a risk or a vendor without agreeing to it. */
export function Offers({ offers }: { readonly offers: readonly OwnershipProposal[] }) {
  return (
    <>
      {offers.map((offer) => (
        <Offer key={`${offer.kind}/${offer.id}`} offer={offer} />
      ))}
    </>
  );
}

function Offer({ offer: { kind, id, name } }: { readonly offer: OwnershipProposal }) {
  const words = text.work;
  const action = useAction();
  const answer = (accept: boolean) =>
    void action.run(async () => {
      const done = await record('POST', `${API.ownerships}/${kind}/${encodeURIComponent(id)}`, myWork, { accept });

      if (done) say(accept ? words.accepted : words.declined);
    });

  return (
    <Box tone="ask">
      <div class="offer">
        <b>{words.proposal(name)}</b>
        <div class="buttons">
          <button type="button" class="button small button-main" disabled={action.busy} onClick={() => answer(true)}>
            {words.accept}
          </button>
          <button type="button" class="button small" disabled={action.busy} onClick={() => answer(false)}>
            {words.decline}
          </button>
        </div>
      </div>
      <FormFailure failure={action.failure} />
    </Box>
  );
}
