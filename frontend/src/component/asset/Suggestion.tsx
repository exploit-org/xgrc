import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { systems as systemsSchema, type AssetSummary, type AssetSuggestion } from '../../model/api.gen.ts';
import { say } from '../../service/toast.ts';
import { useLead, useMaySort } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { Link } from '../common/Link.tsx';
import { Box } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { useWhy } from '../form/useWhy.tsx';
import { MoveAssets, moveTo } from './MoveAssets.tsx';

type SuggestionProps = { readonly suggestion: AssetSuggestion; readonly assets: readonly AssetSummary[] };

/** Where the server would put the assets and why. A person decides. */
export function Suggestion({ suggestion: { systemId, systemName, reason, similar }, assets }: SuggestionProps) {
  const lead = useLead();
  const maySort = useMaySort();
  const known = useResource(API.systems, systemsSchema).data?.systems.some(({ id }) => id === systemId);
  const action = useAction();
  const why = useWhy();
  const [other, setOther] = useState(false);
  const words = text.assets.suggestion;

  function accept(id: string) {
    if (why.isMissing()) return;

    void action.run(async () => {
      let saved = false;

      await why.send(async (reason) => {
        saved = (await moveTo(id, assets, reason)) !== null;
      });

      if (saved) say(text.common.saved);
    });
  }

  return (
    <Box tone="ask">
      <p>
        <b>{systemId ? words.title(systemName, reason) : words.newTitle(systemName, reason)}</b>{' '}
        {assets.length === 1 && similar > 0 && <span class="dim">{words.similar(similar)}</span>}
      </p>
      {!other && why.field}
      {maySort && !other && (
        <div class="buttons">
          {systemId && known && (
            <button type="button" class="button button-main" disabled={action.busy} onClick={() => accept(systemId)}>
              {words.accept(systemName)}
            </button>
          )}
          {!systemId && lead && (
            <Link class="button button-main" to={pathOf('new', { id: 'system', query: systemName })}>
              {words.create}
            </Link>
          )}
          <button type="button" class="button" onClick={() => setOther(true)}>
            {words.other}
          </button>
        </div>
      )}
      {other && <MoveAssets assets={assets} onClose={() => setOther(false)} />}
      <FormFailure failure={action.failure} />
    </Box>
  );
}
