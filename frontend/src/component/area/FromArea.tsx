import { API } from '../../constant/api.ts';
import { area, type AreaId } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { array } from '../../util/schema.ts';
import { pathOfTarget } from '../../util/target.ts';
import { useResource } from '../../util/useResource.ts';
import { Link } from '../common/Link.tsx';

const AREAS = array(area);

/** Why this person answers for something that names nobody. The link leads to the place where the area changes hands. */
export function FromArea({ areaId }: { readonly areaId: AreaId }) {
  const found = useResource(API.areas, AREAS).data?.find(({ id }) => id === areaId);

  return found ? (
    <Link class="link quiet" to={pathOfTarget({ kind: 'AREA', id: areaId })!}>
      {text.owners.from(found.name)}
    </Link>
  ) : null;
}
