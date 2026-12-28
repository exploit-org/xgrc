import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { hold as holdSchema } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { formatDay } from '../../util/time.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { wordsOf, Written } from '../common/Content.tsx';
import { EraseContent, erasableText } from '../common/EraseContent.tsx';
import { Link } from '../common/Link.tsx';
import { Box } from '../common/PageTop.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { HoldForm } from './HoldForm.tsx';

const HOLDS = array(holdSchema);
const NEW = 'new';

/** While one of these lasts, nothing is deleted. A dispute can need what the storage time would remove. */
export function Holds({ mayChange }: { readonly mayChange: boolean }) {
  const words = text.rules;
  const holds = (useResource(API.holds, HOLDS).data ?? []).filter(({ endedAt }) => endedAt === null);
  const [open, setOpen] = useState<string | null>(null);
  const close = () => setOpen(null);

  return (
    <>
      {holds.length === 0 && open !== NEW && <p class="dim">{words.noHolds}</p>}
      <ul class="holds" aria-label={words.holds}>
        {holds.map(({ id, revision, name, incidentId, recordedBy, recordedAt, waiting }) => (
          <li key={id}>
            <p>
              <b>
                <Written content={name} />
              </b> {incidentId ? <Link to={pathOf('incidents', { id: incidentId })}>{incidentId}</Link> : words.holdAll}
              <span class="dim">, {words.since(recordedBy.name, formatDay(recordedAt))}</span>{' '}
              {mayChange && !waiting && (
                <button type="button" class="link quiet" aria-expanded={open === id} onClick={() => setOpen(id)}>
                  {words.endHold}
                  <span class="visually-hidden"> {wordsOf(name)}</span>
                </button>
              )}
            </p>
            <WaitingBox waiting={waiting} />
            {open === id && (
              <Box>
                <ReasonForm label={words.endHoldWhy} action={words.endHold} onReason={(reason) => record('POST', itemPath(API.holds, id, 'end'), holdSchema, { revision, reason })} onClose={close} />
              </Box>
            )}
          </li>
        ))}
      </ul>
      {open === NEW && (
        <Box>
          <HoldForm onSave={(name) => record('POST', API.holds, holdSchema, { name, incidentId: null })} onClose={close} />
        </Box>
      )}
      {mayChange && open !== NEW && (
        <button type="button" class="button after-lines" onClick={() => setOpen(NEW)}>
          {words.addHold}
        </button>
      )}
      <EraseContent contents={holds.flatMap(({ name }) => erasableText(words.holdName, name))} />
    </>
  );
}
