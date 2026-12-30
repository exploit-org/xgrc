import { API } from '../../constant/api.ts';
import { APPLICATION_GUIDE, connectId, DEVICES, DEVICE_SETUPS, DIRECTORY, PEOPLE_SETUPS, SETUP_ICONS, THING_SETUPS, type Setup } from '../../constant/collector.ts';
import { application } from '../../model/api.gen.ts';
import { useHasRole } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Icon } from '../common/Icon.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { ArrivalScene } from '../common/Scene.tsx';

const APPLICATIONS = array(application);

/**
 * The first question of a new installation: what the company has, how its people sign in, what manages its laptops, and which
 * applications describe themselves.
 *
 * @param only the kind of source that the person came for
 * @param asked true when somebody wants to add a source. The start page says nothing about applications that nobody has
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
      <Applications asked={asked} />
    </div>
  );
}

/** Only the server knows them, by the files that somebody gave it. */
function Applications({ asked }: { readonly asked: boolean }) {
  const words = text.connect;
  const administrator = useHasRole('ADMINISTRATOR');
  const known = useResource(administrator ? API.applications : null, APPLICATIONS).data;

  if (!known || (known.length === 0 && !asked)) return null;

  return (
    <>
      <h2 class="choices-title">{words.applicationTitle}</h2>
      {known.length === 0 && (
        <p class="no-applications">
          {words.noApplication} {words.guide}: <code>{APPLICATION_GUIDE}</code>
        </p>
      )}
      <div class="choices" data-kind="applications">
        {known.map(({ kind, name }) => (
          <Link key={kind} class="choice" to={pathOf('connect', { id: connectId(kind) })}>
            <Icon name="machine" />
            <span>
              {name}
              <small>{words.applicationWay}</small>
            </span>
          </Link>
        ))}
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
          <span>
            {words.kinds[setup]}
            <small>{words.ways[setup]}</small>
          </span>
        </Link>
      ))}
    </div>
  );
}
