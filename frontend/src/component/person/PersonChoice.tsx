import { API } from '../../constant/api.ts';
import { personSummary, type PersonSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { InlineForm } from '../form/InlineForm.tsx';
import { OnePerson, NOBODY_CHOSEN } from '../form/OnePerson.tsx';

const PEOPLE = array(personSummary);

/** Everybody else who works here. */
export function useOthers(personId: string | null): readonly PersonSummary[] {
  return (useResource(API.people, PEOPLE).data ?? []).filter(({ id, active }) => active && id !== personId);
}

/** Also those who left. An account of theirs that is still open is what matters most. */
export function useEverybody(): readonly PersonSummary[] {
  return (useResource(API.people, PEOPLE).data ?? []).filter(({ erased }) => !erased);
}

type PersonChoiceProps = {
  readonly others: readonly PersonSummary[];
  readonly label?: string;
  readonly action?: string;
  hintFor?(name: string): string;
  /** @param reason why, when the server wants to know it */
  onChoose(personId: string, reason: string | null): Promise<unknown>;
  onClose(): void;
};

export function PersonChoice({ others, label, action, hintFor, onChoose, onClose }: PersonChoiceProps) {
  const words = text.people;

  if (others.length === 0) return <p>{words.nobodyElse}</p>;

  return (
    <InlineForm initial={NOBODY_CHOSEN} action={action} check={({ id }) => (id ? undefined : text.problem.choose)} onSave={({ id }, reason) => onChoose(id, reason)} onClose={onClose}>
      {(chosen, set, problem) => <OnePerson label={label ?? words.handoverTo} people={others} value={chosen} problem={problem} hint={chosen.id ? hintFor?.(chosen.name) : undefined} onChange={set} />}
    </InlineForm>
  );
}
