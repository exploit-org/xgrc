import type { ComponentChildren } from 'preact';
import type { RequestFailure } from '../../model/failure.ts';
import type { ResourceState } from '../../model/resource.ts';
import { signIn } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from './Link.tsx';

const WAITING_SQUARES = [0, 1, 2, 3];
const LINES = [0, 1, 2, 3, 4];

type AnswerProps<T> = { readonly state: ResourceState<T>; readonly known?: ComponentChildren; readonly children: (data: T) => ComponentChildren };

/**
 * Shows the data, or says why it is missing.
 *
 * `known` is what the page already knows about the same thing. It stands there until the answer comes.
 */
export function Answer<T>({ state: { data, failure, slow, reload }, known, children }: AnswerProps<T>) {
  if (failure && (data === null || failure.kind === 'signedOut')) return <Failure failure={failure} onRetry={reload} />;
  if (data === null) return known && !slow ? <>{known}</> : <Skeleton slow={slow} />;

  return (
    <>
      {failure && (
        <p class="notice" role="status">
          {text.failure.stale}{' '}
          <button type="button" class="link" onClick={reload}>
            {text.failure.retry}
          </button>
        </p>
      )}
      {children(data)}
    </>
  );
}

/** Grey lines in the place of the text. They come late, so a fast answer never flickers. */
function Skeleton({ slow = false }: { readonly slow?: boolean }) {
  return (
    <div class="skeleton" role="status">
      <span class={slow ? 'dim' : 'visually-hidden'}>{slow ? text.common.slow : text.common.loading}</span>
      {LINES.map((index) => (
        <i key={index} aria-hidden="true" />
      ))}
    </div>
  );
}

/** Waits for something outside of XGRC, such as the first answer of a source. */
export function Waiting({ children }: { readonly children: ComponentChildren }) {
  return (
    <div class="waiting dim" role="status">
      <Squaring />
      {children}
    </div>
  );
}

function Squaring() {
  return (
    <span class="squaring" aria-hidden="true">
      {WAITING_SQUARES.map((index) => (
        <i key={index} />
      ))}
    </span>
  );
}

function Failure({ failure, onRetry }: { readonly failure: RequestFailure; onRetry(): void }) {
  const signedOut = failure.kind === 'signedOut';

  if (failure.kind === 'forbidden') return <NotForYou />;

  return (
    <div class="failure" role="alert">
      <h1>{text.failure.titles[failure.kind]}</h1>
      <p class="dim">{failure.kind === 'notFound' ? text.failure.notFound : signedOut ? '' : failure.details}</p>
      {failure.kind !== 'notFound' && (
        <button type="button" class="button" onClick={signedOut ? () => signIn.open() : onRetry}>
          {signedOut ? text.failure.signIn : text.failure.retry}
        </button>
      )}
    </div>
  );
}

/** A link of a colleague that leads to a page for others. */
export function NotForYou() {
  return (
    <div class="failure" role="alert">
      <h1>{text.failure.titles.forbidden}</h1>
      <p class="dim">{text.failure.forbidden}</p>
      <Link class="button" to={pathOf('home')}>
        {text.failure.toOwn}
      </Link>
    </div>
  );
}
