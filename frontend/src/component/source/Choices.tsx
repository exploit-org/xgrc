import { DEVICES, DEVICE_SETUPS, DIRECTORY, NEW_APPLICATION, PEOPLE_SETUPS, SETUP_ICONS, THING_SETUPS, type Setup } from '../../constant/collector.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { Icon } from '../common/Icon.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { ArrivalScene } from '../common/Scene.tsx';

/**
 * The first question of a new installation: what the company has, how its people sign in, and what manages its laptops.
 *
 * @param only the kind of source that the person came for
 * @param asked true when somebody wants to add a source. The start page says nothing about own applications
 */
export function Choices({ only = '', asked = false }: { readonly only?: string; readonly asked?: boolean }) {
  const words = text.connect;

  if (only === DIRECTORY || only === DEVICES)
    return (
      <div class="first">
        <PageTop title={only === DEVICES ? words.deviceTitle : words.peopleTitle} />
        <Tiles setups={only === DEVICES ? DEVICE_SETUPS : PEOPLE_SETUPS} kind={only === DEVICES ? 'devices' : 'people'} />
      </div>
    );

  return (
    <div class="first">
      <ArrivalScene />
      <PageTop title={words.firstTitle} lead={words.firstText} />
      <Tiles setups={THING_SETUPS} kind="things" />
      <h2 class="choices-title">{words.peopleTitle}</h2>
      <Tiles setups={PEOPLE_SETUPS} kind="people" />
      <h2 class="choices-title">{words.deviceTitle}</h2>
      <Tiles setups={DEVICE_SETUPS} kind="devices" />
      {asked && <OwnApplication />}
    </div>
  );
}

/** Every application has the same first step. One that is already here gets another installation on its own page. */
function OwnApplication() {
  const words = text.connect;

  return (
    <>
      <h2 class="choices-title">{words.applicationTitle}</h2>
      <div class="choices" data-kind="applications">
        <Link class="choice" to={pathOf('connect', { id: NEW_APPLICATION })}>
          <Icon name="machine" />
          <span>{words.ownApplication}</span>
        </Link>
      </div>
    </>
  );
}

function Tiles({ setups, kind }: { readonly setups: readonly Setup[]; readonly kind: 'things' | 'people' | 'devices' }) {
  const words = text.connect;

  return (
    <div class="choices" data-kind={kind}>
      {setups.map((setup) => (
        <Link key={setup} class="choice" to={pathOf('connect', { id: setup })}>
          <Icon name={SETUP_ICONS[setup]} />
          <span>{words.kinds[setup]}</span>
        </Link>
      ))}
    </div>
  );
}
