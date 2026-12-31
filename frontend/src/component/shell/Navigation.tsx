import { useEffect, useState } from 'preact/hooks';
import { API, SIGN_OUT_PATH } from '../../constant/api.ts';
import type { IconName } from '../../constant/icons.ts';
import { aiEntrance, home, myWork, type CurrentUser } from '../../model/api.gen.ts';
import type { PageName } from '../../model/route.ts';
import { isReader, useOffice, useUser } from '../../service/user.ts';
import { text, type Dictionary } from '../../text/text.ts';
import { decisionsIn } from '../../util/due.ts';
import { pathOf } from '../../util/route.ts';
import { useResource } from '../../util/useResource.ts';
import { Icon, Logo } from '../common/Icon.tsx';
import { Link } from '../common/Link.tsx';

type Item = { readonly page: Exclude<PageName, 'missing'>; readonly icon: IconName; readonly name: keyof Dictionary['nav'] & ('home' | 'work' | 'systems' | 'assets' | 'people' | 'risks' | 'incidents' | 'policies' | 'rules' | 'controls' | 'frameworks' | 'approvals' | 'sources') };

const RULES: Item = { page: 'handbook', icon: 'document', name: 'rules' };
const APPROVALS: Item = { page: 'approvals', icon: 'second', name: 'approvals' };
const SOURCES: Item = { page: 'sources', icon: 'cloud', name: 'sources' };
const ASSETS: Item = { page: 'assets', icon: 'assets', name: 'assets' };
const INCIDENTS: Item = { page: 'incidents', icon: 'incident', name: 'incidents' };
const OFFICE: readonly Item[] = [
  { page: 'home', icon: 'home', name: 'home' },
  { page: 'people', icon: 'person', name: 'people' },
  { page: 'risks', icon: 'risk', name: 'risks' },
  INCIDENTS,
  { page: 'policies', icon: 'document', name: 'policies' },
  { page: 'controls', icon: 'check', name: 'controls' },
  { page: 'frameworks', icon: 'paper', name: 'frameworks' }
];
const OWNER: readonly Item[] = [{ page: 'home', icon: 'home', name: 'work' }, { page: 'systems', icon: 'assets', name: 'systems' }, INCIDENTS, RULES];

/** With more than this, the last place of the bar opens the rest. */
const MOST_ON_PHONE = 5;

/** A page inside of another one keeps its place in the menu. */
const PLACE: Partial<Record<PageName, PageName>> = {
  work: 'home',
  findings: 'home',
  tasks: 'home',
  sessions: 'controls',
  systems: 'assets',
  vendors: 'assets',
  sources: 'assets',
  connect: 'assets',
  applications: 'assets',
  method: 'risks',
  requirements: 'frameworks',
  links: 'frameworks',
  evidence: 'controls',
  reviews: 'people',
  data: 'assets',
  handbook: 'policies'
};
const PLACE_OF_OWNER: Partial<Record<PageName, PageName>> = { work: 'home', findings: 'home', tasks: 'home', sessions: 'home', risks: 'home', connect: 'sources', applications: 'sources', assets: 'systems', vendors: 'systems', data: 'systems', controls: 'home', reviews: 'home' };

/** Only what the person needs. Everything else still opens by its address when the role allows it. */
function itemsFor(user: CurrentUser): readonly Item[] {
  const { roles, isOwner, decider } = user;
  const answers = roles.includes('APPROVER') || decider;
  const [home, ...office] = OFFICE as readonly [Item, ...Item[]];

  // A director decides and does not look through servers.
  const things = roles.some((role) => role === 'LEAD' || role === 'AUDITOR') ? [ASSETS] : roles.includes('ADMINISTRATOR') ? [SOURCES] : [];

  if (isReader(user)) return [home, ...(answers ? [APPROVALS] : []), ...things, ...office];

  const own = isOwner ? OWNER : [RULES, INCIDENTS];
  const [first, ...rest] = own as readonly [Item, ...Item[]];
  const mine = answers ? [first, APPROVALS, ...rest] : own;

  return roles.includes('ADMINISTRATOR') ? [SOURCES, ...mine.map((item) => (item.page === 'home' ? { ...item, page: 'work' as const } : item))] : mine;
}

/** The entry of the menu that a page belongs to: its own one, the one above it, or the first one of the person. */
function placeOf(page: PageName, items: readonly Item[], office: boolean): PageName | undefined {
  const above = (office ? PLACE : PLACE_OF_OWNER)[page];
  const places: readonly (PageName | undefined)[] = [page, above, page === 'connect' || page === 'applications' ? 'sources' : undefined, above === 'home' ? 'work' : undefined, page === 'home' ? items[0]?.page : undefined];

  return places.find((place) => items.some((item) => item.page === place));
}

export function Navigation({ page }: { readonly page: PageName }) {
  const user = useUser();
  const office = useOffice();
  const forOffice = useResource(office ? API.home : null, home).data?.work;
  const forOwner = useResource(!office && user.isOwner ? API.myWork : null, myWork).data?.work;
  const work = forOffice ?? forOwner;
  const items = itemsFor(user);
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [page]);

  const place = placeOf(page, items, office);
  // The first page of an auditor has no list of work.
  const open = user.roles.includes('AUDITOR') ? 0 : (work?.todo.length ?? 0);
  const counts: Partial<Record<PageName, number>> = { home: open, work: open, approvals: user.waitingForMe + (work ? decisionsIn(work).length : 0) };

  // A phone has room for four of them. The others open above the bar.
  const isMany = items.length > MOST_ON_PHONE;

  return (
    <nav class="nav" data-many={isMany || undefined} data-more={more || undefined} aria-label={text.nav.label}>
      <div class="logo">
        <Logo />
        <span>{text.product}</span>
      </div>
      {items.map((item) => (
        <Link key={item.name} to={pathOf(item.page)} class="nav-link" current={items.length === 1 || item.page === place}>
          <Icon name={item.icon} />
          <span>{text.nav[item.name]}</span>
          <Count value={counts[item.page] ?? 0} />
        </Link>
      ))}
      {isMany && (
        <button type="button" class="nav-link nav-more" data-current={items.findIndex(({ page: own }) => own === place) >= MOST_ON_PHONE - 1 || undefined} aria-expanded={more} onClick={() => setMore(!more)}>
          <Icon name="more" />
          <span>{text.nav.more}</span>
        </button>
      )}
      <div class="nav-end">
        <AiLink />
        <Link to={pathOf('incidents', { id: 'report' })} class="nav-report">
          {text.nav.report}
        </Link>
        <SignOut />
      </div>
    </nav>
  );
}

function Count({ value }: { readonly value: number }) {
  if (value === 0) return null;

  return (
    <span class="nav-count" aria-label={text.nav.todo(value)}>
      {value}
    </span>
  );
}

/** For everybody once an AI may be used, and before that only for whoever can allow it. */
export function AiLink() {
  const entrance = useResource(API.aiEntrance, aiEntrance).data;

  return entrance?.open || entrance?.mayChange ? <Link to={pathOf('ai')}>{text.ai.nav}</Link> : null;
}

/** On a phone it stands at the end of the page. */
export function SignOut() {
  return <a href={SIGN_OUT_PATH}>{text.nav.signOut}</a>;
}
