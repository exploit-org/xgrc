import { iconOfProvider } from '../../constant/accounts.ts';
import type { Account } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { isOpen } from '../../util/account.ts';
import { Icon } from '../common/Icon.tsx';

type AccountMarkProps = {
  readonly account: Pick<Account, 'provider' | 'product' | 'place' | 'state'>;
  /** Somebody who left can still use it. */
  readonly bad?: boolean;
  /** The name of the place stands next to it. */
  readonly silent?: boolean;
};

/** The sign of a place. A closed account is crossed out, so nobody needs the color to see it. */
export function AccountMark({ account, bad = false, silent = false }: AccountMarkProps) {
  const words = text.people;
  const label = `${account.product}, ${account.place}: ${words.accounts.states[account.state]}`;

  return (
    <span class="account-mark" data-closed={!isOpen(account) || undefined} data-bad={(bad && isOpen(account)) || undefined} role={silent ? undefined : 'img'} aria-label={silent ? undefined : label} title={label}>
      <Icon name={iconOfProvider(account.provider)} />
    </span>
  );
}
