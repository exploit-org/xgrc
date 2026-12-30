import { PEEK_KINDS, type Filters, type PageName, type Peek, type PeekKind, type Route } from '../model/route.ts';

type Shape = { readonly least: number; readonly most: number };
type KnownPage = Exclude<PageName, 'missing'>;

/** How many parts may follow the name of a page. */
const PAGES: Readonly<Record<Exclude<KnownPage, 'home'>, Shape>> = {
  work: { least: 0, most: 0 },
  approvals: { least: 0, most: 0 },
  assets: { least: 0, most: 1 },
  systems: { least: 0, most: 2 },
  vendors: { least: 1, most: 1 },
  data: { least: 1, most: 1 },
  risks: { least: 0, most: 1 },
  incidents: { least: 0, most: 1 },
  method: { least: 0, most: 0 },
  policies: { least: 0, most: 2 },
  controls: { least: 0, most: 1 },
  frameworks: { least: 0, most: 1 },
  links: { least: 0, most: 0 },
  ai: { least: 0, most: 0 },
  guide: { least: 1, most: 1 },
  requirements: { least: 2, most: 2 },
  people: { least: 0, most: 1 },
  reviews: { least: 1, most: 1 },
  sources: { least: 0, most: 0 },
  applications: { least: 1, most: 1 },
  connect: { least: 0, most: 1 },
  findings: { least: 1, most: 1 },
  sessions: { least: 1, most: 1 },
  tasks: { least: 1, most: 1 },
  evidence: { least: 1, most: 1 },
  handbook: { least: 0, most: 1 },
  new: { least: 1, most: 1 }
};
const PEEK = 'peek';
const OLD_PANEL = 'open';

const PAGE_OF_KIND: Readonly<Record<PeekKind, KnownPage>> = {
  asset: 'assets',
  system: 'systems',
  vendor: 'vendors',
  risk: 'risks',
  control: 'controls',
  policy: 'policies',
  task: 'tasks',
  person: 'people',
  data: 'data'
};
/** Names of the side windows of the earlier interface. People have them in bookmarks and tickets. */
const OLD_KINDS: Readonly<Record<string, PeekKind>> = { asset: 'asset', system: 'system', vendor: 'vendor', risk: 'risk', policy: 'policy', work: 'control' };
const OLD_LISTS: Readonly<Record<string, string>> = { vendors: '/assets?tab=vendors', evidence: '/controls', audit: '/frameworks', scope: '/frameworks' };
/** Tabs of the page that once had everything about an audit. The others were frameworks. */
const OLD_AUDIT_TABS: Readonly<Record<string, string>> = { controls: '/controls', sessions: '/controls?tab=tasks' };
const OWN_PARAMETERS: readonly string[] = ['tab', 'q', PEEK, OLD_PANEL];

export function parseRoute(location: string): Route {
  const { pathname, searchParams, hash } = new URL(location, 'http://localhost');
  const [name = '', ...parts] = pathname.slice(1).split('/').map(decode);
  const [id = '', part = ''] = parts;

  return {
    page: pageOf(name, parts),
    id,
    part,
    tab: searchParams.get('tab') ?? '',
    query: searchParams.get('q') ?? '',
    filters: Object.fromEntries([...searchParams].filter(([key]) => !OWN_PARAMETERS.includes(key))),
    peek: parsePeek(searchParams.get(PEEK)),
    rule: decode(hash.slice(1))
  };
}

/** Where an address of the earlier interface leads now, or null for a current one. */
export function redirectOf(location: string): string | null {
  const { pathname, searchParams } = new URL(location, 'http://localhost');
  const [name = '', id = ''] = pathname.slice(1).split('/').map(decode);
  const [kind = '', ...rest] = (searchParams.get(OLD_PANEL) ?? '').split(':');
  const known = OLD_KINDS[kind];
  const tab = searchParams.get('tab') ?? '';

  if (known && rest.length > 0) return pathOfPeek({ kind: known, id: rest.join(':') });
  if (name === 'audit' && tab !== '') return OLD_AUDIT_TABS[tab] ?? pathOf('frameworks', { id: tab });
  if (name === 'audit' && id === 'package') return OLD_LISTS[name]!;
  if (name === 'applicability' && id !== '') return pathOf('frameworks', { id, tab: name });
  if (id !== '') return null;

  return OLD_LISTS[name] ?? null;
}

type PathOptions = {
  readonly id?: string;
  readonly part?: string;
  readonly tab?: string;
  readonly query?: string;
  readonly filters?: Filters;
  readonly peek?: Peek | null;
  readonly rule?: string;
};

export function pathOf(page: KnownPage, { id = '', part = '', tab = '', query = '', filters = {}, peek = null, rule = '' }: PathOptions = {}): string {
  const parameters = new URLSearchParams();

  if (tab) parameters.set('tab', tab);
  if (query) parameters.set('q', query);

  Object.entries(filters).filter(([, value]) => value !== '').forEach(([key, value]) => parameters.set(key, value));

  if (peek) parameters.set(PEEK, `${peek.kind}:${peek.id}`);

  const path = page === 'home' ? '/' : `/${[page, id, part].filter(Boolean).map(encodeURIComponent).join('/')}`;
  const search = parameters.toString();

  return [path, search && `?${search}`, rule && `#${encodeURIComponent(rule)}`].filter(Boolean).join('');
}

/** The page of something that a row shows next to the list. */
export function pathOfPeek({ kind, id }: Peek): string {
  return pathOf(PAGE_OF_KIND[kind], { id });
}

/** The same page with another filter, search or peek. */
export function changeRoute({ page, ...route }: Route, change: PathOptions): string {
  return pathOf(page === 'missing' ? 'home' : page, { ...route, ...change });
}

function pageOf(name: string, parts: readonly string[]): PageName {
  if (name === '') return parts.length === 0 ? 'home' : 'missing';

  const shape = Object.hasOwn(PAGES, name) ? PAGES[name as keyof typeof PAGES] : undefined;
  const filled = parts.filter(Boolean).length;
  const fits = shape !== undefined && filled === parts.length && filled >= shape.least && filled <= shape.most;

  return fits ? (name as PageName) : 'missing';
}

function parsePeek(value: string | null): Peek | null {
  const end = value?.indexOf(':') ?? -1;

  if (value === null || end < 1) return null;

  const kind = PEEK_KINDS.find((item) => item === value.slice(0, end));
  const id = value.slice(end + 1);

  return kind && id ? { kind, id } : null;
}

function decode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}
