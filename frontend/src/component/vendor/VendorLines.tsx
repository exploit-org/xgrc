import { API } from '../../constant/api.ts';
import { vendorDetail, type VendorSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { COLOR_OF, byUrgency } from '../../util/square.ts';
import { pathOf } from '../../util/route.ts';
import { useAhead } from '../../util/useAhead.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Mark } from '../common/Square.tsx';

type VendorLinesProps = { readonly vendors: readonly VendorSummary[]; readonly own?: boolean; readonly peek?: boolean };

export function VendorLines({ vendors, own = false, peek = true }: VendorLinesProps) {
  const ahead = useAhead(API.vendors, vendorDetail);

  if (vendors.length === 0) return <p class="empty">{text.common.empty}</p>;

  return (
    <Lines label={text.assets.tabs.vendors} shift={vendors.map(({ id }) => id).join()}>
      {vendors.map((vendor) => {
        const missing = vendor.needs.find(({ status }) => status === 'BROKEN');

        return (
          <Line
            key={vendor.id}
            name={`vendor/${vendor.id}`}
            to={peek ? undefined : pathOf('vendors', { id: vendor.id })}
            peek={{ kind: 'vendor', id: vendor.id }}
            ahead={ahead(vendor.id)}
            start={<Icon name="vendor" />}
            title={vendor.name}
            detail={missing ? text.vendors.missing[missing.kind] : vendor.purpose}
            end={
              <>
                <span class="squares">
                  {vendor.needs
                    .filter(({ status }) => status !== 'NOT_APPLICABLE')
                    .toSorted(byUrgency)
                    .map(({ kind, status }) => (
                      <Mark key={kind} color={COLOR_OF[status]} title={`${text.vendors.needs[kind]}: ${text.status[status]}`} />
                    ))}
                </span>
                {!own && <OwnerPicture owner={vendor.owner} asked={vendor.ownOwner !== null} />}
              </>
            }
          />
        );
      })}
    </Lines>
  );
}
