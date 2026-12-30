/** What a table row can show next to the page on a wide screen. Everything else opens its own page. */
export const PEEK_KINDS = ['asset', 'system', 'vendor', 'risk', 'control', 'policy', 'task', 'person', 'data'] as const;
export type PeekKind = (typeof PEEK_KINDS)[number];
export type Peek = { readonly kind: PeekKind; readonly id: string };

export type PageName =
  | 'home'
  | 'work'
  | 'approvals'
  | 'assets'
  | 'systems'
  | 'vendors'
  | 'data'
  | 'risks'
  | 'incidents'
  | 'method'
  | 'policies'
  | 'controls'
  | 'frameworks'
  | 'links'
  | 'ai'
  | 'guide'
  | 'requirements'
  | 'people'
  | 'reviews'
  | 'sources'
  | 'applications'
  | 'connect'
  | 'findings'
  | 'sessions'
  | 'tasks'
  | 'evidence'
  | 'handbook'
  | 'new'
  | 'missing';

export type Filters = Readonly<Record<string, string>>;

export type Route = {
  readonly page: PageName;
  /** The object of the page. Empty for a list. */
  readonly id: string;
  /** What to do with the object, such as `add`, or the requirement of a standard. */
  readonly part: string;
  readonly tab: string;
  readonly query: string;
  /** What the list of the page leaves out, by the name of the filter. */
  readonly filters: Filters;
  readonly peek: Peek | null;
  /** The rule of a policy that a reference leads to. */
  readonly rule: string;
};
