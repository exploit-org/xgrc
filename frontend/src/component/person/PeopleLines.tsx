import { API } from '../../constant/api.ts';
import { personDetail, type PersonSummary } from '../../model/api.gen.ts';
import { useUser } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { isAdministrator, isOpen, lacksSecondFactor, placesOf } from '../../util/account.ts';
import { formatDay } from '../../util/time.ts';
import { useAhead } from '../../util/useAhead.ts';
import { Avatar } from '../common/Avatar.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { AccountMark } from './AccountMark.tsx';
import { urgencyOf } from './urgency.ts';

type PeopleLinesProps = {
  readonly people: readonly PersonSummary[];
  readonly label: string;
  /** Names that more than one person has. */
  readonly shared: ReadonlySet<string>;
  /** Whatever there is to say about these people stands somewhere else already. */
  readonly calm?: boolean;
  readonly fold?: { readonly most: number; readonly first: number };
};

/** Who it is, what is wrong, and where they can get in. */
export function PeopleLines({ people, label, shared, calm = false, fold }: PeopleLinesProps) {
  const words = text.people;
  const { personId } = useUser();
  const ahead = useAhead(API.people, personDetail);
  const { shown, more } = useFold(people, false, fold);

  function quietly(person: PersonSummary) {
    if (person.leftOn) return words.leftOn(formatDay(person.leftOn));
    if (!isAdministrator(person)) return null;

    return words.administratorOf(placesOf(person.accounts.filter((account) => isOpen(account) && account.administrator === 'YES'), words.providers).join(', '));
  }

  return (
    <>
      <Lines class="lines people" label={label} shift={shown.map(({ id }) => id).join()}>
        {shown.map((person) => {
          const sentence = calm ? null : urgencyOf(person);
          const isGone = person.attention.includes('LEFT_BUT_OPEN');

          return (
            <Line
              key={person.id}
              name={`person/${person.id}`}
              peek={{ kind: 'person', id: person.id }}
              ahead={ahead(person.id)}
              faded={!person.active && !sentence}
              start={<Avatar name={person.erased ? null : person.name} />}
              title={
                <>
                  {person.erased ? words.erased(person.name) : person.name}
                  {person.id === personId && <span class="dim">, {words.you}</span>}
                  {shared.has(person.name) && !person.erased && <span class="dim namesake"> {person.email}</span>}
                </>
              }
              detail={sentence ? <span class={isGone ? 'problem' : 'open-question'}>{sentence}</span> : quietly(person)}
              end={
                <span class="marks">
                  {person.accounts.map((account) => (
                    <AccountMark key={account.id} account={account} bad={isGone || lacksSecondFactor(account)} />
                  ))}
                </span>
              }
            />
          );
        })}
      </Lines>
      {more}
    </>
  );
}
