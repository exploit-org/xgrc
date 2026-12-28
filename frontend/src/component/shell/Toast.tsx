import { useEffect, useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { proposals } from '../../model/api.gen.ts';
import { onProposed } from '../../service/application.ts';
import { onToast, say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { waitsFor } from '../../util/confirmers.ts';
import { pathOf } from '../../util/route.ts';
import { useResource } from '../../util/useResource.ts';
import { Link } from '../common/Link.tsx';

const WAITING_MS = 7_000;

export function Toast() {
  const [message, setMessage] = useState('');
  const [proposed, setProposed] = useState('');

  useEffect(() => {
    onToast(setMessage);
    onProposed((id) => {
      say('');
      setProposed(id);
    });
  }, []);

  return (
    <div role="status">
      {message && (
        <div key={message} class="toast">
          {message}
        </div>
      )}
      {!message && proposed && <WaitingToast key={proposed} id={proposed} onEnd={() => setProposed('')} />}
    </div>
  );
}

/** Nothing has changed yet, and the person learns at once who has to agree. */
function WaitingToast({ id, onEnd }: { readonly id: string; onEnd(): void }) {
  const words = text.approvals;
  const { data, failure } = useResource(API.proposals, proposals);
  const proposal = data?.waiting.find((item) => item.id === id);
  const known = proposal !== undefined || failure !== null;

  useEffect(() => {
    if (!known) return;

    const timer = setTimeout(onEnd, WAITING_MS);

    return () => clearTimeout(timer);
  }, [known]);

  if (!known) return null;

  return (
    <div class="toast" data-waits>
      {proposal?.missingRole ? waitsFor([], proposal.missingRole) : words.saved(proposal?.confirmers ?? [])}
      <Link class="link" to={pathOf('approvals')}>
        {words.look}
      </Link>
    </div>
  );
}
