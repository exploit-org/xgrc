import type { ComponentChildren } from 'preact';
import { API } from '../../constant/api.ts';
import { computer, dataSummary, readComputer, systems as systemsSchema, vendorSummary } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { router } from '../../service/navigation.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { laptopsOf } from '../../util/computer.ts';
import { changeRoute, pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { ComputerList } from '../asset/ComputerList.tsx';
import { SystemList } from '../asset/SystemList.tsx';
import { UnsortedAssets } from '../asset/UnsortedAssets.tsx';
import { Answer } from '../common/Answer.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { Tabs } from '../common/Tabs.tsx';
import { DataTab } from '../data/DataTab.tsx';
import { VendorList } from '../vendor/VendorList.tsx';
import { VendorSuggestions } from '../vendor/VendorSuggestions.tsx';

const TABS = ['systems', 'unsorted', 'data', 'vendors', 'computers'] as const;
type TabName = (typeof TABS)[number];
const DATA = array(dataSummary);
const VENDORS = array(vendorSummary);
const COMPUTERS = array(computer);
const READ_COMPUTERS = array(readComputer);

/** Everything the company has, ordered by the systems that people talk about. */
export function AssetsPage({ route }: { readonly route: Route }) {
  const found = useResource(API.systems, systemsSchema);
  const data = useResource(API.data, DATA);
  const vendors = useResource(API.vendors, VENDORS);
  const computers = useResource(API.computers, COMPUTERS);
  const read = useResource(API.readComputers, READ_COMPUTERS);
  const tab = TABS.find((name) => name === route.tab) ?? 'systems';
  const counts: Readonly<Record<TabName, number | undefined>> = {
    systems: found.data?.systems.length,
    unsorted: found.data?.unsorted,
    data: data.data?.length,
    vendors: vendors.data?.length,
    computers: computers.data && read.data ? laptopsOf(computers.data, read.data).length : undefined
  };
  const contents: Readonly<Record<TabName, () => ComponentChildren>> = {
    systems: () => <Answer state={found}>{(all) => <SystemList systems={all} route={route} />}</Answer>,
    unsorted: () => <UnsortedAssets route={route} />,
    data: () => <Answer state={data}>{(kinds) => <DataTab kinds={kinds} route={route} />}</Answer>,
    vendors: () => (
      <>
        <Answer state={vendors}>{(all) => <VendorList vendors={all} route={route} />}</Answer>
        <VendorSuggestions />
      </>
    ),
    computers: () => <Answer state={computers}>{(records) => <Answer state={read}>{(all) => <ComputerList laptops={laptopsOf(records, all)} route={route} />}</Answer>}</Answer>
  };

  return (
    <>
      <PageTop title={text.assets.title}>
        <Link class="button" to={pathOf('sources')}>
          {text.assets.sources}
        </Link>
        <AddButtons tab={tab} />
      </PageTop>
      <Tabs
        label={text.assets.title}
        value={tab}
        tabs={TABS.map((id) => ({ id, name: text.assets.tabs[id], count: counts[id] }))}
        onChange={(next) => router().open(changeRoute(route, { tab: next === 'systems' ? '' : next, query: '', filters: {}, peek: null }))}
      />
      {contents[tab]()}
    </>
  );
}

function AddButtons({ tab }: { readonly tab: TabName }) {
  const lead = useLead();
  const table = { vendors: 'vendor', computers: 'computer' }[tab as string];

  if (!lead || tab === 'data') return null;

  return (
    <>
      {table && (
        <Link class="button" to={pathOf('new', { id: 'table', query: table })}>
          {text.paste.open}
        </Link>
      )}
      {tab === 'vendors' && (
        <Link class="button" to={pathOf('new', { id: 'vendor' })}>
          {text.assets.newVendor}
        </Link>
      )}
      {!table && (
        <Link class="button" to={pathOf('new', { id: 'system' })}>
          {text.assets.newSystem}
        </Link>
      )}
    </>
  );
}
