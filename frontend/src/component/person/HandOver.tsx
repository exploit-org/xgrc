import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { myWork, type OwnershipProposal } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { openPage } from '../../service/pages.ts';
import { say } from '../../service/toast.ts';
import { useUser } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { Box } from '../common/PageTop.tsx';
import { PersonChoice, useOthers } from './PersonChoice.tsx';

/** An owner gives one thing to a colleague, who has to agree. */
export function HandOver({ kind, id }: Pick<OwnershipProposal, 'kind' | 'id'>) {
  const words = text.people;
  const { personId } = useUser();
  const others = useOthers(personId);
  const [open, setOpen] = useState(false);

  async function give(to: string) {
    if (await record('POST', `${API.ownerships}/${kind}/${encodeURIComponent(id)}/handover`, myWork, { to })) say(words.handedOver);
    openPage('home');
  }

  if (!open)
    return (
      <button type="button" class="link quiet last" onClick={() => setOpen(true)}>
        {words.giveAway}
      </button>
    );

  return (
    <Box>
      <PersonChoice others={others} action={words.giveAwayAction} hintFor={words.handoverText} onChoose={give} onClose={() => setOpen(false)} />
    </Box>
  );
}
