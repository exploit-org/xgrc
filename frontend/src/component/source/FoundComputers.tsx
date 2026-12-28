import { API } from '../../constant/api.ts';
import { readComputer } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { usePolling } from '../../util/usePolling.ts';
import { useResource } from '../../util/useResource.ts';
import { Link } from '../common/Link.tsx';
import { Step } from './Step.tsx';

const COMPUTERS = array(readComputer);

/** How many laptops the tool manages, and those that still need a person. */
export function FoundComputers() {
  const words = text.connect;
  const { data, reload } = useResource(API.readComputers, COMPUTERS);
  const found = data?.length ?? 0;
  const alone = data?.filter(({ assigned }) => assigned === false).length ?? 0;

  usePolling(found === 0, reload);

  return (
    <Step number={4} state="now" title={words.foundComputers(found)}>
      {alone > 0 && <p class="lead">{words.aloneComputers(alone)}</p>}
      <div class="buttons after-lines">
        <Link class="button button-main" to={pathOf('assets', { tab: 'computers' })}>
          {alone > 0 ? words.toAlone : words.toComputers}
        </Link>
        <Link class="button" to={pathOf('connect')}>
          {words.more}
        </Link>
      </div>
    </Step>
  );
}
