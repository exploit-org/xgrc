import { useState } from 'preact/hooks';
import type { Owner, SharedAccount } from '../../model/api.gen.ts';
import { useRunsArea } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Link } from '../common/Link.tsx';
import { Box, Section } from '../common/PageTop.tsx';
import { NOBODY_CHOSEN } from '../form/OnePerson.tsx';
import { AccountMark } from '../person/AccountMark.tsx';
import { AccountHead } from './AccountHead.tsx';
import { PurposeForm } from './PurposeForm.tsx';
import { WhoForm } from './WhoForm.tsx';

/** Accounts that no single person uses, what each is for, and who answers for it. */
export function SharedAccounts({ shared }: { readonly shared: readonly SharedAccount[] }) {
  const words = text.people.shared;

  return (
    <Section title={words.title}>
      {shared.length === 0 && <p class="dim">{words.none}</p>}
      <ul class="accounts" aria-label={words.title}>
        {shared.map((item) => (
          <Shared key={item.account.id} item={item} />
        ))}
      </ul>
    </Section>
  );
}

function Shared({ item: { account, purpose, responsible, waiting } }: { readonly item: SharedAccount }) {
  const words = text.people;
  const mayAssign = useRunsArea('people');
  const [open, setOpen] = useState<'purpose' | 'person' | null>(null);
  const close = () => setOpen(null);
  const chosen = responsible?.personId ? { id: responsible.personId, name: responsible.name } : NOBODY_CHOSEN;

  return (
    <li>
      <AccountMark account={account} silent />
      <div class="account-row">
        <AccountHead account={account}>
          <p>
            {purpose ?? words.shared.bySource(words.providers[account.provider])}
            {responsible && (
              <>
                . {text.common.owner}: <Responsible person={responsible} />
              </>
            )}
          </p>
        </AccountHead>
        {mayAssign && !waiting && !open && (
          <div class="buttons">
            <button type="button" class="link quiet" onClick={() => setOpen('purpose')}>
              {words.shared.change}
              <span class="visually-hidden"> {account.login}</span>
            </button>
            <button type="button" class="link quiet" onClick={() => setOpen('person')}>
              {words.shared.person}
              <span class="visually-hidden"> {account.login}</span>
            </button>
          </div>
        )}
        {waiting && <WaitingBox waiting={waiting} locked />}
        {open && <Box>{open === 'person' ? <WhoForm account={account} onClose={close} /> : <PurposeForm account={account} initial={{ purpose: purpose ?? '', responsible: chosen }} onClose={close} />}</Box>}
      </div>
    </li>
  );
}

/** Nobody asks this person for an answer, unlike the owner of a system. */
function Responsible({ person: { personId, name } }: { readonly person: Owner }) {
  return personId ? <Link to={pathOf('people', { id: personId })}>{name}</Link> : <>{name}</>;
}
