import { useRef, useState } from 'preact/hooks';
import type { ReviewedAccount, ReviewedPlace } from '../../model/api.gen.ts';
import { decide } from '../../service/reviews.ts';
import { text } from '../../text/text.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { useRememberRow } from '../../util/useNextRow.ts';
import { Written } from '../common/Content.tsx';
import { agoOf } from '../common/Names.tsx';
import { FormFailure } from '../form/Form.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { TextField } from '../form/Fields.tsx';

type ReviewAccountsProps = {
  readonly reviewId: string;
  readonly place: ReviewedPlace;
  readonly accounts: readonly ReviewedAccount[];
  readonly label: string;
  /** Nothing can be decided any more. */
  readonly closed: boolean;
};

/** Accounts with their two answers. */
export function ReviewAccounts({ reviewId, place, accounts, label, closed }: ReviewAccountsProps) {
  return (
    <ul class="review-lines" aria-label={label}>
      {accounts.map((item) => (
        <AccountLine key={item.account.id} reviewId={reviewId} place={place} item={item} closed={closed} />
      ))}
    </ul>
  );
}

type AccountLineProps = Pick<ReviewAccountsProps, 'reviewId' | 'place' | 'closed'> & { readonly item: ReviewedAccount };

function AccountLine({ reviewId, place, item, closed }: AccountLineProps) {
  const words = text.reviews;
  const { account, person, flags, decision, own, deciders, mayDecide } = item;
  const action = useAction();
  const row = useRef<HTMLLIElement>(null);
  const remember = useRememberRow();
  const [asking, setAsking] = useState(false);
  const name = person?.name ?? (account.name || account.login);

  async function answer(keep: boolean, reason: string | null) {
    remember(row.current);
    await decide(reviewId, place, { accountId: account.id, keep, reason });
  }

  // Whoever looks wrong at first sight needs a reason to stay, and so does a change of mind. Everybody else needs a click.
  const keep = () => (flags.length > 0 || decision?.keep === false ? setAsking(true) : void action.run(() => answer(true, null)));

  return (
    <li ref={row}>
      <div class="review-line">
        <div>
          <b>{name}</b> {name !== account.login && <span class="dim">{account.login}</span>}
          <p class="dim">
            {flags.length > 0 && <span class="open-question">{flags.map((flag) => words.flagsShort[flag]).join(', ')}. </span>}
            {account.lastSignInAt ? words.lastSignIn(agoOf(account.lastSignInAt)) : words.signInUnknown}
          </p>
          {decision && <Decided decision={decision} />}
          {own && !decision && <p class="open-question">{words.own(deciders)}</p>}
        </div>
        {mayDecide && !closed && !asking && (
          <div class="buttons">
            {decision?.keep !== true && (
              <button type="button" class="button small" data-decide disabled={action.busy} onClick={keep}>
                {words.keep}
                <span class="visually-hidden"> {name}</span>
              </button>
            )}
            {decision?.keep !== false && (
              <button type="button" class="button small" data-decide={decision ? true : undefined} disabled={action.busy} onClick={() => void action.run(() => answer(false, null))}>
                {words.remove}
                <span class="visually-hidden"> {name}</span>
              </button>
            )}
          </div>
        )}
      </div>
      {asking && (
        <InlineForm initial="" action={words.keep} check={(reason) => (reason.trim() === '' ? text.problem.required : undefined)} onSave={(reason) => answer(true, reason.trim())} onClose={() => setAsking(false)}>
          {(reason, set, problem) => <TextField label={words.keepWhy} placeholder={words.keepWhyHint} value={reason} problem={problem} onChange={set} />}
        </InlineForm>
      )}
      <FormFailure failure={action.failure} />
    </li>
  );
}

function Decided({ decision: { keep, reason, decidedBy, decidedAt } }: { readonly decision: NonNullable<ReviewedAccount['decision']> }) {
  const words = text.reviews;

  return (
    <p>
      <span class="dim">{(keep ? words.keptBy : words.removedBy)(decidedBy.name, formatDay(decidedAt))}</span>
      {reason && (
        <>
          . <Written content={reason} />
        </>
      )}
    </p>
  );
}
