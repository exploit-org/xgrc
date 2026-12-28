import type { ComponentChildren } from 'preact';
import type { Account } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { AccountFacts } from '../person/AccountList.tsx';

type AccountHeadProps = { readonly account: Account; /** What is known about it besides the place. */ readonly children?: ComponentChildren };

/** An account without a person is recognized by its name in the place and by what it can do there. */
export function AccountHead({ account, children }: AccountHeadProps) {
  const words = text.people;

  return (
    <div class="account-head">
      <p class="account-name">
        <b>{account.login}</b>
        <span class="dim">
          {[words.providers[account.provider], account.place].join(', ')}
          {account.name && `, ${account.name}`}
        </span>
      </p>
      {children}
      <AccountFacts account={account} />
    </div>
  );
}
