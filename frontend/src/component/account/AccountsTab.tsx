import type { ComponentChildren } from 'preact';
import type { Accounts } from '../../model/api.gen.ts';
import type { ResourceState } from '../../model/resource.ts';
import { text } from '../../text/text.ts';
import { Answer } from '../common/Answer.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { NoSignIn } from '../person/NoSignIn.tsx';
import { AccountPlaces } from './AccountPlaces.tsx';
import { SharedAccounts } from './SharedAccounts.tsx';
import { Strays } from './Strays.tsx';

export function AccountsTab({ tabs, state }: { readonly tabs: ComponentChildren; readonly state: ResourceState<Accounts> }) {
  const words = text.people;

  return (
    <>
      <PageTop title={words.title} />
      {tabs}
      <AccountsContent state={state} />
    </>
  );
}

export function AccountsContent({ state }: { readonly state: ResourceState<Accounts> }) {
  return (
    <Answer state={state}>
      {({ strays, shared, places }) => (
        <>
          <NoSignIn places={places} />
          {places.length > 0 && (
            <>
              <Strays strays={strays} />
              <SharedAccounts shared={shared} />
              <AccountPlaces places={places} />
            </>
          )}
        </>
      )}
    </Answer>
  );
}
