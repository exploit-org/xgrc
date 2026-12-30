import { GUIDES, type GuideName, type GuidePlace } from '../constant/guides.ts';
import type { Inline, LinkOf } from './markdown.ts';
import { pathOf } from './route.ts';

const WEB = /^https?:\/\//i;
/** The last part of `docs/roles.md`, or the folder of `deploy/aws/README.md`. */
const NAME = /(?:^|\/)([\w-]+)(?:\/README)?\.md$/;
const ATTACHED = /^[\w-]+\.json$/;

export function guideOf(name: string): GuideName | null {
  return GUIDES.find((item) => item === name) ?? null;
}

export function pathOfGuide({ name, part = '' }: GuidePlace): string {
  return pathOf('guide', { id: name, rule: part });
}

/** Guides link to each other by their files. A file that does not come with the server has no address here. */
export function linksOf(guide: GuideName): LinkOf {
  return (href) => {
    if (WEB.test(href)) return href;

    const [file = '', part = ''] = href.split('#');
    const name = file === '' ? guide : guideOf(NAME.exec(file)?.[1] ?? '');

    if (name) return pathOfGuide({ name, part });

    return ATTACHED.test(file) ? `/guides/${guide}/${file}` : null;
  };
}

export function plainText(parts: readonly Inline[]): string {
  return parts.map((part) => ('children' in part ? plainText(part.children) : part.text)).join('');
}

/** The name of a heading in a link, as every reader of Markdown makes it. */
export function anchorOf(heading: string): string {
  return heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
}
