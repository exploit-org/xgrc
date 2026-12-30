import type { AreaId } from '../../model/api.gen.ts';
import { refuseArea } from '../../service/areas.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { ReasonForm } from '../form/ReasonForm.tsx';

type NotMineProps = { readonly area: { readonly id: AreaId; readonly name: string }; onClose(): void };

/** The lead reads the reason and chooses somebody else. */
export function NotMine({ area: { id, name }, onClose }: NotMineProps) {
  const words = text.owners;
  const refuse = async (reason: string) => {
    await refuseArea(id, reason);
    say(words.handedBack(name));
  };

  return <ReasonForm label={words.notMineWhy} placeholder={words.notMineHint} action={words.notMine} onReason={refuse} onClose={onClose} />;
}
