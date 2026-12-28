import { useState } from 'preact/hooks';
import type { NewArea } from '../../model/api.gen.ts';
import { refuseArea } from '../../service/areas.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { Box } from '../common/PageTop.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';

/** One line for each area that the person has just got. Nobody has to accept it. */
export function NewAreas({ areas }: { readonly areas: readonly NewArea[] }) {
  return (
    <>
      {areas.map((area) => (
        <NewAreaBox key={area.id} area={area} />
      ))}
    </>
  );
}

function NewAreaBox({ area: { id, name } }: { readonly area: NewArea }) {
  const words = text.owners;
  const [open, setOpen] = useState(false);

  return (
    <Box>
      <div class="offer">
        <b>{words.youOwn(name)}</b>
        {!open && (
          <button type="button" class="button small" onClick={() => setOpen(true)}>
            {words.notMine}
            <span class="visually-hidden">: {name}</span>
          </button>
        )}
      </div>
      {open && <NotMine area={{ id, name }} onClose={() => setOpen(false)} />}
    </Box>
  );
}

/** The lead reads the reason and chooses somebody else. */
export function NotMine({ area: { id, name }, onClose }: { readonly area: NewArea; onClose(): void }) {
  const words = text.owners;
  const refuse = async (reason: string) => {
    await refuseArea(id, reason);
    say(words.handedBack(name));
  };

  return <ReasonForm label={words.notMineWhy} placeholder={words.notMineHint} action={words.notMine} onReason={refuse} onClose={onClose} />;
}
