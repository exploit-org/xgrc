import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { API } from '../constant/api.ts';
import { currentUser, method, myWork, type CurrentUser } from '../model/api.gen.ts';
import type { Route } from '../model/route.ts';
import { onAccessEnded } from '../service/application.ts';
import { router } from '../service/navigation.ts';
import { isReader, isShutOut, MethodContext, UserContext } from '../service/user.ts';
import { text } from '../text/text.ts';
import { pathOf, pathOfPeek } from '../util/route.ts';
import { usePresence } from '../util/usePresence.ts';
import { useResource } from '../util/useResource.ts';
import { useRoute } from '../util/useRoute.ts';
import { useWide } from '../util/useWide.ts';
import { ClosedAccess, EndedAccess } from './access/ClosedAccess.tsx';
import { Answer } from './common/Answer.tsx';
import { PeekContext } from './common/Lines.tsx';
import { Link } from './common/Link.tsx';
import { Page } from './page/Page.tsx';
import { StartPage } from './page/StartPage.tsx';
import { PeekContent } from './peek/PeekContent.tsx';
import { StopBar } from './policy/StopBar.tsx';
import { AiLink, Navigation, SignOut } from './shell/Navigation.tsx';
import { SidePeek } from './shell/SidePeek.tsx';
import { Toast } from './shell/Toast.tsx';

export function App() {
  const me = useResource(API.me, currentUser);
  // Any request can learn first that the access has ended. This holds until the next answer about the person.
  const [refused, setRefused] = useState<CurrentUser | null>(null);
  const known = useRef(me.data);

  known.current = me.data;

  useLayoutEffect(
    () =>
      onAccessEnded(() => {
        setRefused(known.current);
        me.reload();
      }),
    [me.reload]
  );

  return (
    <>
      <Answer state={me}>{(user) => (user.accessEnded || user === refused ? <EndedAccess user={user} /> : <Person user={user} />)}</Answer>
      <Toast />
    </>
  );
}

/** Somebody who is only asked to look after something needs the page with the question, and not only the rules. */
function Person({ user }: { readonly user: CurrentUser }) {
  const idle = !isReader(user) && !user.isOwner && !user.decider && user.areas.length === 0;
  const own = useResource(idle ? API.myWork : null, myWork);
  const hasWork = user.isOwner || user.decider || user.areas.length > 0 || (own.data?.proposals.length ?? 0) > 0;
  const person = useMemo(() => ({ ...user, isOwner: hasWork }), [user, hasWork]);

  if (isShutOut(user)) return <ClosedAccess user={user} />;

  // Without the answer the first page would show for a moment and then become another one.
  if (idle && own.data === null && own.failure === null) return null;

  return (
    <UserContext.Provider value={person}>
      <Shell user={person} />
    </UserContext.Provider>
  );
}

function Shell({ user }: { readonly user: CurrentUser }) {
  const route = useRoute(router());
  const wide = useWide();
  const names = useResource(isReader(user) || user.isOwner ? API.method : null, method);
  const peek = useMemo(() => route.peek, [route.peek?.kind, route.peek?.id]);
  const { shown, leaving } = usePresence(wide ? peek : null);
  const page = usePlaceOnPage(route);
  const isStart = user.startNeeded && route.page === 'home';

  // Without the room for both, a link to a short look leads to the page.
  useEffect(() => {
    if (peek && !wide) router().replace(pathOfPeek(peek));
  }, [peek, wide]);

  if (isStart) return <StartPage route={route} />;

  return (
    <MethodContext.Provider value={names.data}>
      <PeekContext.Provider value={wide ? peek : null}>
        <div class="shell">
          <a class="skip" href="#page">
            {text.nav.skip}
          </a>
          <Navigation page={route.page} />
          <main ref={page} id="page" class="page" tabIndex={-1} data-peek={wide && peek ? 'open' : undefined}>
            <Page key={`${route.page}/${route.id}/${route.part}`} route={route} />
            <footer class="page-end">
              <AiLink />
              <Link to={pathOf('incidents', { id: 'report' })} class="">
                {text.nav.report}
              </Link>
              <SignOut />
            </footer>
          </main>
          {shown && (
            <SidePeek peek={shown} leaving={leaving}>
              <PeekContent key={`${shown.kind}:${shown.id}`} peek={shown} />
            </SidePeek>
          )}
          {user.roles.includes('APPROVER') && <StopBar />}
        </div>
      </PeekContext.Provider>
    </MethodContext.Provider>
  );
}

/** A new page starts at its top. On the way back the page is where the person left it. */
function usePlaceOnPage({ page, id, part }: Route) {
  const element = useRef<HTMLElement>(null);
  const places = useRef(new Map<string, number>());
  const name = `${page}/${id}/${part}`;

  useLayoutEffect(() => {
    const main = element.current;

    if (!main) return;

    main.scrollTop = router().isReturning() ? (places.current.get(name) ?? 0) : 0;

    if (!main.contains(document.activeElement)) main.focus({ preventScroll: true });

    const remember = () => void places.current.set(name, main.scrollTop);

    main.addEventListener('scroll', remember, { passive: true });

    return () => main.removeEventListener('scroll', remember);
  }, [name]);

  return element;
}
