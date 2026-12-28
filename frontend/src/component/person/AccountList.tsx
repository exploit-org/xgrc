import { useState } from 'preact/hooks';
import type { Account, PersonSummary } from '../../model/api.gen.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { isOpen, lacksSecondFactor } from '../../util/account.ts';
import { formatDay } from '../../util/time.ts';
import { agoOf } from '../common/Names.tsx';
import { Box } from '../common/PageTop.tsx';
import { AccountMark } from './AccountMark.tsx';
import { ReleaseForm } from './ReleaseForm.tsx';

/** Every account of one person: open or not, how well it is protected, and how we know that it is theirs. */
export function AccountList({ person, locked }: { readonly person: PersonSummary; /** Something about this person waits for an answer already. */ readonly locked: boolean }) {
  const words = text.people.accounts;
  const isGone = person.attention.includes('LEFT_BUT_OPEN');

  if (person.accounts.length === 0) return <p class="dim">{words.none}</p>;

  return (
    <ul class="accounts" aria-label={words.title}>
      {person.accounts
        .toSorted((a, b) => Number(isOpen(b)) - Number(isOpen(a)))
        .map((account) => (
          <OwnAccount key={account.id} account={account} person={person} bad={isGone} locked={locked} />
        ))}
    </ul>
  );
}

type OwnAccountProps = { readonly account: Account; readonly person: PersonSummary; readonly bad: boolean; readonly locked: boolean };

function OwnAccount({ account, person, bad, locked }: OwnAccountProps) {
  const words = text.people;
  const lead = useLead();
  const [open, setOpen] = useState(false);
  const isBad = bad && isOpen(account);
  const mayDetach = lead && !locked && account.joined === 'BY_PERSON';

  return (
    <li>
      <AccountMark account={account} bad={isBad || lacksSecondFactor(account)} silent />
      <div>
        <p class="account-name">
          <b>{words.providers[account.provider]}</b> <span>{account.login}</span>
          <span class="account-state" data-bad={isBad || undefined}>
            {words.accounts.states[account.state]}
          </span>
        </p>
        <AccountFacts account={account} />
        <p class="account-end">
          <Joined account={account} />
          {mayDetach && !open && (
            <button type="button" class="link quiet" onClick={() => setOpen(true)}>
              {words.accounts.detach}
              <span class="visually-hidden"> {account.login}</span>
            </button>
          )}
        </p>
        {mayDetach && open && (
          <Box>
            <ReleaseForm account={account} personId={person.id} onClose={() => setOpen(false)} />
          </Box>
        )}
      </div>
    </li>
  );
}

/** What the place says about an account, and what it does not say. */
export function AccountFacts({ account }: { readonly account: Account }) {
  const words = text.people.accounts;
  const { kind, administrator, secondFactor, lastSignInAt } = account;
  const signIn = words.lastSignIn(lastSignInAt ? agoOf(lastSignInAt) : words.unknown);
  const facts = isOpen(account) ? [words.special[kind], words.administrator[administrator]].filter(Boolean) : [];

  return (
    <p class="account-facts">
      {facts.map((fact) => (
        <span key={fact}>{fact}</span>
      ))}
      {isOpen(account) && <span class={secondFactor === 'OFF' ? 'problem' : undefined}>{words.factor[secondFactor]}</span>}
      <span>{signIn}</span>
    </p>
  );
}

function Joined({ account: { joined, joinedBy } }: { readonly account: Account }) {
  const words = text.people.accounts;

  if (joined !== 'BY_PERSON') return <span>{words.joined[joined]}</span>;

  return joinedBy && <span>{words.joinedBy(joinedBy.name, formatDay(joinedBy.at))}</span>;
}
