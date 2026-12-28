import { API } from '../../constant/api.ts';
import { systemDetail, systems as systemsSchema, type AssetSummary } from '../../model/api.gen.ts';
import { api } from '../../service/application.ts';
import { putAssets } from '../../service/systems.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useResource } from '../../util/useResource.ts';
import { Link } from '../common/Link.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { Picker } from '../form/Picker.tsx';

type MoveAssetsProps = { readonly assets: readonly AssetSummary[]; onClose(): void };

/** Asks for the system and puts the assets there. */
export function MoveAssets({ assets, onClose }: MoveAssetsProps) {
  const systems = useResource(API.systems, systemsSchema).data?.systems ?? [];
  const others = systems.filter(({ id }) => assets.some(({ systemId }) => systemId !== id));

  return (
    <InlineForm initial={{ id: '', name: '' }} action={text.assets.asset.move} check={({ id }) => (id ? undefined : text.problem.choose)} onSave={({ id }, reason) => moveTo(id, assets, reason)} onClose={onClose}>
      {({ name }, set, problem) => (
        <Picker
          label={text.assets.asset.moveTo}
          items={others.map((system) => ({ id: system.id, name: system.name, detail: system.purpose }))}
          value={name}
          problem={problem}
          hint={<Link to={pathOf('new', { id: 'system' })}>{text.assets.newSystemPage.title}</Link>}
          onWrite={(written) => set({ id: '', name: written })}
          onChoose={({ id, name: chosen }) => set({ id, name: chosen })}
        />
      )}
    </InlineForm>
  );
}

/** The list does not know the revision of the system, so it is read right before. */
export async function moveTo(systemId: string, assets: readonly Pick<AssetSummary, 'id'>[], reason: string | null) {
  const { state } = await api.read(itemPath(API.systems, systemId), systemDetail);

  return putAssets(systemId, state.revision, assets.map(({ id }) => id), false, reason);
}
