import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { accounts, personSummary, type Accounts } from '../../model/api.gen.ts';
import type { ResourceState } from '../../model/resource.ts';
import type { Route } from '../../model/route.ts';
import { router } from '../../service/navigation.ts';
import { openPage } from '../../service/pages.ts';
import { useLead, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { changeRoute, pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { AccessTab } from '../access/AccessTab.tsx';
import { OwnersTab } from '../area/OwnersTab.tsx';
import { AccountsContent, AccountsTab } from '../account/AccountsTab.tsx';
import { Answer } from '../common/Answer.tsx';
import { Box, PageTop } from '../common/PageTop.tsx';
import { Tabs } from '../common/Tabs.tsx';
import { NewPersonForm } from '../person/NewPersonForm.tsx';
import { NoSignIn } from '../person/NoSignIn.tsx';
import { ResponsibilitiesTab } from '../person/ResponsibilitiesTab.tsx';
import { ReviewsTab } from '../review/ReviewsTab.tsx';
import { PeopleList } from '../person/PeopleList.tsx';

const PEOPLE = array(personSummary);
const TABS = ['people', 'owners', 'responsibilities', 'accounts', 'access', 'reviews'] as const;

export function PeoplePage({ route }: { readonly route: Route }) {
  return useOffice() ? <Tabbed route={route} /> : <OnePart route={route} />;
}

/** Somebody without a role has no list of people, only the part that belongs to their work. */
function OnePart({ route }: { readonly route: Route }) {
  const isAccounts = route.tab === 'accounts';
  const found = useResource(isAccounts ? API.accounts : null, accounts);
  const title = isAccounts ? text.people.accounts.title : text.owners.title;

  return (
    <>
      <PageTop title={title} crumbs={[[text.nav.work, pathOf('home')]]} />
      {isAccounts ? <AccountsContent state={found} /> : <OwnersTab wanted={route.rule} />}
    </>
  );
}

function Tabbed({ route }: { readonly route: Route }) {
  const words = text.access.tabs;
  const found = useResource(API.accounts, accounts);
  // The filters of the list of people have their place in the address too.
  const chosen = TABS.find((name) => name === route.tab) ?? 'people';
  const strays = found.data?.strays.length ?? 0;
  const counts = { people: undefined, owners: undefined, responsibilities: undefined, accounts: strays > 0 ? strays : undefined, access: undefined, reviews: undefined };
  const tabs = <Tabs tabs={TABS.map((id) => ({ id, name: words[id], count: counts[id] }))} value={chosen} label={words.people} onChange={(id) => openPage('people', { tab: id === 'people' ? '' : id })} />;

  switch (chosen) {
    case 'owners':
      return (
        <>
          <PageTop title={text.people.title} />
          {tabs}
          <OwnersTab wanted={route.rule} />
        </>
      );
    case 'responsibilities':
      return (
        <>
          <PageTop title={text.people.title} />
          {tabs}
          <ResponsibilitiesTab route={route} />
        </>
      );
    case 'accounts':
      return <AccountsTab tabs={tabs} state={found} />;
    case 'access':
      return <AccessTab tabs={tabs} />;
    case 'reviews':
      return <ReviewsTab tabs={tabs} />;
    default:
      return <Everybody tabs={tabs} route={route} found={found} />;
  }
}

type EverybodyProps = { readonly tabs: ComponentChildren; readonly route: Route; readonly found: ResourceState<Accounts> };

function Everybody({ tabs, route, found }: EverybodyProps) {
  const words = text.people;
  const lead = useLead();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageTop title={words.title}>
        <input class="search" type="search" aria-label={words.picker.search} placeholder={words.picker.search} value={route.query} onInput={(event) => router().replace(changeRoute(route, { query: event.currentTarget.value }))} />
        {lead && (
          <button type="button" class="button" aria-expanded={adding} onClick={() => setAdding(!adding)}>
            {words.add}
          </button>
        )}
      </PageTop>
      {tabs}
      {adding && (
        <Box>
          <NewPersonForm onAdded={({ id }) => openPage('people', { id })} onClose={() => setAdding(false)} />
        </Box>
      )}
      {found.data && <NoSignIn places={found.data.places} />}
      <Answer state={useResource(API.people, PEOPLE)}>{(people) => <PeopleList people={people} route={route} />}</Answer>
    </>
  );
}
