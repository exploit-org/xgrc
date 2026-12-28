import { API } from '../../constant/api.ts';
import { area, type AreaId } from '../../model/api.gen.ts';
import { useHasRole, useRunsArea } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Link } from '../common/Link.tsx';

const AREAS = array(area);

function useAreaOwner(id: AreaId): string | null {
  return useResource(API.areas, AREAS).data?.find((item) => item.id === id)?.owner?.name ?? null;
}

/** The way to the blanks, or who fills them in. */
export function FillIn() {
  const words = text.policies;
  const mayFill = useRunsArea('security');
  const owner = useAreaOwner('security');

  if (!mayFill) return owner && <span class="dim">{words.fillsIn(owner)}</span>;

  return (
    <Link class="button button-main" to={pathOf('policies', { tab: 'blanks' })}>
      {words.fillIn}
    </Link>
  );
}

/** The way to the approval, or who decides. */
export function Decides() {
  const words = text.policies;
  const approver = useHasRole('APPROVER');
  const owner = useAreaOwner('decisions');

  if (!approver) return owner && <span class="dim">{words.decides(owner)}</span>;

  return (
    <Link class="button button-main" to={pathOf('policies', { tab: 'approve' })}>
      {words.approve}
    </Link>
  );
}
