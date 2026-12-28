import { PEOPLE_SETUPS, SETUP_ICONS, THING_SETUPS, type Setup } from '../../constant/collector.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { Icon } from '../common/Icon.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { ArrivalScene } from '../common/Scene.tsx';

/** The first question of a new installation: what the company has, and how its people sign in. */
export function Choices({ onlyPeople = false }: { readonly onlyPeople?: boolean }) {
  const words = text.connect;

  if (onlyPeople)
    return (
      <div class="first">
        <PageTop title={words.peopleTitle} />
        <Tiles setups={PEOPLE_SETUPS} kind="people" />
      </div>
    );

  return (
    <div class="first">
      <ArrivalScene />
      <PageTop title={words.firstTitle} lead={words.firstText} />
      <Tiles setups={THING_SETUPS} kind="things" />
      <h2 class="choices-title">{words.peopleTitle}</h2>
      <Tiles setups={PEOPLE_SETUPS} kind="people" />
    </div>
  );
}

function Tiles({ setups, kind }: { readonly setups: readonly Setup[]; readonly kind: 'things' | 'people' }) {
  const words = text.connect;

  return (
    <div class="choices" data-kind={kind}>
      {setups.map((setup) => (
        <Link key={setup} class="choice" to={pathOf('connect', { id: setup })}>
          <Icon name={SETUP_ICONS[setup]} />
          <span>
            {words.kinds[setup]}
            <small>{words.ways[setup]}</small>
          </span>
        </Link>
      ))}
    </div>
  );
}
