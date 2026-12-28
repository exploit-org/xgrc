import type { Finding } from '../../model/api.gen.ts';
import { shortName } from '../../util/name.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from '../common/Link.tsx';

/** The asset and its system, each a click away. */
export function WhereItIs({ finding: { assetId, assetName, systemId, systemName } }: { readonly finding: Finding }) {
  return (
    <>
      <Link to={pathOf('assets', { id: assetId })}>{shortName(assetName)}</Link>
      {systemId && systemName && (
        <>
          , <Link to={pathOf('systems', { id: systemId })}>{systemName}</Link>
        </>
      )}
    </>
  );
}
