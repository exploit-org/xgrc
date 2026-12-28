import type { ComponentChildren } from 'preact';
import type { CurrentUser } from '../../model/api.gen.ts';
import { SIGN_OUT_PATH } from '../../constant/api.ts';
import { cache } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { Logo } from '../common/Icon.tsx';
import { PageTop } from '../common/PageTop.tsx';

type ClosedAccessProps = { readonly user: CurrentUser };

/** An auditor before somebody has opened the access: one sentence and whom to ask. */
export function ClosedAccess({ user: { accessContacts } }: ClosedAccessProps) {
  const words = text.access.shut;

  return (
    <Closed title={words.title}>
      <p>{accessContacts.length > 0 ? words.ask(accessContacts) : words.askNobody}</p>
      <div class="buttons">
        <button type="button" class="button button-main" onClick={() => cache.changed()}>
          {words.again}
        </button>
        <a class="link quiet" href={SIGN_OUT_PATH}>
          {text.nav.signOut}
        </a>
      </div>
    </Closed>
  );
}

/** Somebody whose leaving is recorded. The answer about the person says whom to ask, and it can come a moment later. */
export function EndedAccess({ user: { accessContacts, accessEnded } }: ClosedAccessProps) {
  const words = text.access.over;

  return (
    <Closed title={words.title}>
      <p>
        {words.why} {accessEnded && (accessContacts.length > 0 ? words.ask(accessContacts) : words.askNobody)}
      </p>
      <div class="buttons">
        <a class="button button-main" href={SIGN_OUT_PATH}>
          {text.nav.signOut}
        </a>
      </div>
    </Closed>
  );
}

function Closed({ title, children }: { readonly title: string; readonly children: ComponentChildren }) {
  return (
    <main class="closed-access page">
      <div class="logo">
        <Logo />
        <span>{text.product}</span>
      </div>
      <PageTop title={title} />
      {children}
    </main>
  );
}
