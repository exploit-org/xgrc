import { DIRECTORY } from '../../constant/collector.ts';
import type { NextStep } from '../../model/api.gen.ts';
import { useHasRole } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from '../common/Link.tsx';

/** Nobody can say whether it works, because no source sees it. */
export function MissingSources({ sources }: { readonly sources: NextStep['sources'] }) {
  const words = text.control.source;
  const administrator = useHasRole('ADMINISTRATOR');

  return (
    <>
      <p>
        <b>{words.title}</b>
      </p>
      <ul class="plain step-sources">
        {sources.map(({ kind, sourceId, problem }) => (
          <li key={`${kind}/${sourceId}`}>
            <span>
              {text.assets.sourceNames[kind] ?? kind} {sourceId && <span class="dim">{sourceId}</span>} <span class="dim">{words.problems[problem]}</span>
            </span>
            <Link class="button small" to={problem === 'NOT_CONNECTED' && administrator ? pathOf('connect', { id: kind === DIRECTORY ? DIRECTORY : kind }) : pathOf('sources')}>
              {problem === 'NOT_CONNECTED' && administrator ? words.connect : text.common.open}
              <span class="visually-hidden"> {text.assets.sourceNames[kind]}</span>
            </Link>
          </li>
        ))}
      </ul>
      {!administrator && <p class="dim">{text.sources.forAdministrator}</p>}
    </>
  );
}
