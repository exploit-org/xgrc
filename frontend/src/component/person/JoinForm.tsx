import { API } from '../../constant/api.ts';
import { personSummary, type PersonSummary } from '../../model/api.gen.ts';
import { openPage } from '../../service/pages.ts';
import { joinPeople } from '../../service/people.ts';
import { text } from '../../text/text.ts';
import { joinDirection } from '../../util/account.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { InlineForm } from '../form/InlineForm.tsx';
import { NOBODY_CHOSEN, OnePerson, type Chosen } from '../form/OnePerson.tsx';

const PEOPLE = array(personSummary);

type Direction = { readonly from: PersonSummary; readonly to: PersonSummary };
type JoinFormProps = { readonly id: string; /** Already known, so nobody has to look for this person. */ readonly into?: Chosen; onClose(): void };

/** Two entries become one person. The entry that looks after nothing goes into the other one. */
export function JoinForm({ id, into, onClose }: JoinFormProps) {
  const words = text.people.actions;
  const people = useResource(API.people, PEOPLE).data ?? [];

  function directionTo(chosen: Chosen): Direction | null {
    const own = people.find((person) => person.id === id);
    const other = people.find((person) => person.id === chosen.id);

    return own && other ? joinDirection(own, other) : null;
  }

  function problemOf(chosen: Chosen): string | undefined {
    const direction = directionTo(chosen);

    if (!direction) return text.problem.choose;

    return direction.from.looksAfter > 0 ? words.joinBusy : undefined;
  }

  // Accounts that leave their entry need a second person. An entry without any just disappears.
  const movesAccounts = (chosen: Chosen) => (directionTo(chosen)?.from.accounts.length ?? 0) > 0;

  async function join(chosen: Chosen, reason: string | null) {
    const { from, to } = directionTo(chosen)!;

    if (await joinPeople(from.id, to.id, reason)) openPage('people', { id: to.id });
  }

  return (
    <InlineForm initial={into ?? NOBODY_CHOSEN} action={words.joinSave} check={problemOf} needsReason={movesAccounts} onSave={join} onClose={onClose}>
      {(chosen, set, problem) => {
        const direction = directionTo(chosen);

        return (
          <>
            {!into && <OnePerson label={words.joinWho} people={people.filter((person) => person.id !== id && !person.erased)} value={chosen} problem={problem} onChange={set} />}
            {direction && <p>{words.joinText(direction.to.name, movesAccounts(chosen))}</p>}
            {into && problem && <p class="problem">{problem}</p>}
          </>
        );
      }}
    </InlineForm>
  );
}
