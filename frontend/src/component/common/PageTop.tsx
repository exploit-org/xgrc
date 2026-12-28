import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { text } from '../../text/text.ts';
import { Link } from './Link.tsx';
import { CopyButton } from './CopyButton.tsx';

/** A name with the address of its page. */
export type Crumb = readonly [string, string];

type PageTopProps = {
  readonly title: string;
  /** What the title shows when it needs more than text. */
  readonly name?: ComponentChildren;
  /** The way here from a page of the menu. */
  readonly crumbs?: readonly Crumb[];
  /** What kind of page this is, at the end of the way. */
  readonly here?: string;
  readonly lead?: ComponentChildren;
  readonly children?: ComponentChildren;
};

export function PageTop({ title, name, crumbs = [], here, lead, children }: PageTopProps) {
  useEffect(() => {
    document.title = `${title} – ${text.product}`;
  }, [title, text]);

  return (
    <header class="top">
      {crumbs.length > 0 && (
        <nav class="crumbs" aria-label={text.nav.crumbs}>
          {crumbs.map(([label, path]) => (
            <Link key={path} class="crumb" to={path}>
              {label}
            </Link>
          ))}
          {here && <span>{here}</span>}
          <CopyButton class="copy-link" value={window.location.origin + window.location.pathname}>
            {text.common.copyLink}
          </CopyButton>
        </nav>
      )}
      <div class="top-line">
        <h1>{name ?? title}</h1>
        {children && <div class="buttons">{children}</div>}
      </div>
      {lead && <p class="lead">{lead}</p>}
    </header>
  );
}

type SectionProps = { readonly title: ComponentChildren; readonly count?: ComponentChildren; readonly action?: ComponentChildren; readonly children: ComponentChildren };

/** One part of a page. */
export function Section({ title, count, action, children }: SectionProps) {
  return (
    <section class="section">
      <div class="section-top">
        <h2>
          {title}
          {count !== undefined && <span> {count}</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

type BoxProps = { readonly tone?: 'soft' | 'ask' | 'bad'; readonly children: ComponentChildren };

export function Box({ tone = 'soft', children }: BoxProps) {
  return (
    <div class="box" data-tone={tone}>
      {children}
    </div>
  );
}
