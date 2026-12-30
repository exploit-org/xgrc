export type Inline =
  | { readonly kind: 'text' | 'code'; readonly text: string }
  | { readonly kind: 'strong' | 'emphasis'; readonly children: readonly Inline[] }
  | { readonly kind: 'link'; readonly href: string; readonly children: readonly Inline[] };
export type Block =
  | { readonly kind: 'heading'; readonly level: number; readonly children: readonly Inline[] }
  | { readonly kind: 'paragraph' | 'quote'; readonly children: readonly Inline[] }
  | { readonly kind: 'list'; readonly ordered: boolean; readonly items: readonly (readonly Inline[])[] }
  | { readonly kind: 'code'; readonly text: string }
  | { readonly kind: 'table'; readonly head: readonly (readonly Inline[])[]; readonly rows: readonly (readonly (readonly Inline[])[])[] }
  /** A list whose items can have commands and lists of their own. */
  | { readonly kind: 'steps'; readonly ordered: boolean; readonly items: readonly (readonly Block[])[] }
  | { readonly kind: 'line' };

const FENCE = /^\s*```/;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*$/;
const LINE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const QUOTE = /^\s*>\s?/;
const BULLET = /^\s*[-*+]\s+/;
const NUMBER = /^\s*\d{1,9}[.)]\s+/;
/**
 * Code, image, link, bold and italic, in this order. Every part is bounded by its own closing mark. The parts of a link
 * also have a greatest length, because otherwise each opening bracket would look through the rest of the document.
 */
const INLINE =
  /\\([\\`*_{}[\]()#+\-.!>])|`([^`]+)`|!\[([^\]]{0,300})\]\([^)\s]{0,2000}(?:\s{1,9}"[^"]{0,300}")?\)|\[([^\]]{1,300})\]\(([^)\s]{1,2000})(?:\s{1,9}"[^"]{0,300}")?\)|\*\*([^*]+(?:\*[^*]+\*[^*]*)*)\*\*|\*([^*\s][^*]*)\*|\b_([^_\s][^_]*)_\b/;
const SAFE_LINK = /^(?:https?:\/\/|mailto:)/i;

const TABLE = /^\s*\|.*\|\s*$/;
const TABLE_LINE = /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/;

/**
 * Our own guides, which also have tables and steps with commands in them. A policy keeps the smaller part, because
 * somebody has already signed what it looks like.
 */
export function parseGuide(source: string, linkOf: LinkOf): readonly Block[] {
  return parse(source.replaceAll('\r\n', '\n').split('\n'), { isGuide: true, linkOf });
}

/** A small part of Markdown. HTML stays visible as text, and an image leaves only its description. */
export function parseMarkdown(source: string): readonly Block[] {
  return parse(source.replaceAll('\r\n', '\n').split('\n'), POLICY);
}

/** The address behind a link, or null for a place that does not exist here. */
export type LinkOf = (href: string) => string | null;
type Reading = { readonly isGuide: boolean; readonly linkOf: LinkOf };

const POLICY: Reading = { isGuide: false, linkOf: (href) => (SAFE_LINK.test(href) ? href : null) };

function parse(lines: readonly string[], reading: Reading): readonly Block[] {
  const blocks: Block[] = [];
  let position = 0;

  while (position < lines.length) {
    const { block, next } = readBlock(lines, position, reading);

    if (block) blocks.push(block);

    position = next;
  }

  return blocks;
}

type Read = { readonly block: Block | null; readonly next: number };

function readBlock(lines: readonly string[], start: number, reading: Reading): Read {
  const line = lines[start]!;
  const heading = HEADING.exec(line);

  if (line.trim() === '') return { block: null, next: start + 1 };
  if (FENCE.test(line)) return readCode(lines, start);
  if (heading) return { block: { kind: 'heading', level: heading[1]!.length, children: parseInline(heading[2]!, reading) }, next: start + 1 };
  if (LINE.test(line)) return { block: { kind: 'line' }, next: start + 1 };
  if (QUOTE.test(line)) return readQuote(lines, start, reading);
  if (reading.isGuide && TABLE.test(line) && TABLE_LINE.test(lines[start + 1] ?? '')) return readTable(lines, start, reading);

  const readItems = reading.isGuide ? readSteps : readList;

  if (BULLET.test(line)) return readItems(lines, start, BULLET, false, reading);
  if (NUMBER.test(line)) return readItems(lines, start, NUMBER, true, reading);

  const end = endOf(lines, start + 1, (other) => !startsBlock(other));

  return { block: { kind: 'paragraph', children: parseInline(join(lines.slice(start, end)), reading) }, next: end };
}

function readCode(lines: readonly string[], start: number): Read {
  const end = endOf(lines, start + 1, (line) => !FENCE.test(line));

  return { block: { kind: 'code', text: lines.slice(start + 1, end).join('\n') }, next: end + 1 };
}

function readQuote(lines: readonly string[], start: number, reading: Reading): Read {
  const end = endOf(lines, start, (line) => QUOTE.test(line));

  return { block: { kind: 'quote', children: parseInline(join(lines.slice(start, end).map((line) => line.replace(QUOTE, ''))), reading) }, next: end };
}

function readList(lines: readonly string[], start: number, marker: RegExp, ordered: boolean, reading: Reading): Read {
  const items: string[] = [];
  let position = start;

  for (; position < lines.length; position++) {
    const line = lines[position]!;

    if (marker.test(line)) items.push(line.replace(marker, ''));
    else if (startsBlock(line)) break;
    else items.push(`${items.pop()} ${line.trim()}`);
  }

  return { block: { kind: 'list', ordered, items: items.map((item) => parseInline(item, reading)) }, next: position };
}

/** Everything that stands under the text of an item belongs to it. */
function readSteps(lines: readonly string[], start: number, marker: RegExp, ordered: boolean, reading: Reading): Read {
  const items: (readonly Block[])[] = [];
  let position = start;

  while (position < lines.length && marker.test(lines[position]!)) {
    const [mark] = marker.exec(lines[position]!)!;
    const end = endOf(lines, position + 1, (line) => line.trim() === '' || indentOf(line) >= mark.length);
    const [first, ...rest] = lines.slice(position, end);

    items.push(parse([first!.slice(mark.length), ...rest.map((line) => line.slice(mark.length))], reading));
    position = end;
  }

  return { block: { kind: 'steps', ordered, items }, next: position };
}

function readTable(lines: readonly string[], start: number, reading: Reading): Read {
  const end = endOf(lines, start, (line) => TABLE.test(line));
  const [head = [], ...rows] = lines.slice(start, end).filter((_, index) => index !== 1).map((line) => line.trim().slice(1, -1).split('|').map((cell) => parseInline(cell.trim(), reading)));

  return { block: { kind: 'table', head, rows }, next: end };
}

function indentOf(line: string): number {
  return line.length - line.trimStart().length;
}

function startsBlock(line: string): boolean {
  return line.trim() === '' || [FENCE, HEADING, LINE, QUOTE, BULLET, NUMBER].some((pattern) => pattern.test(line));
}

function endOf(lines: readonly string[], start: number, belongs: (line: string) => boolean): number {
  let end = start;

  while (end < lines.length && belongs(lines[end]!)) end++;

  return end;
}

function join(lines: readonly string[]): string {
  return lines.map((line) => line.trim()).join(' ');
}

function parseInline(source: string, reading: Reading): readonly Inline[] {
  const parts: Inline[] = [];
  let rest = source;

  for (let match = INLINE.exec(rest); match; match = INLINE.exec(rest)) {
    if (match.index > 0) parts.push({ kind: 'text', text: rest.slice(0, match.index) });

    parts.push(toInline(match, reading));
    rest = rest.slice(match.index + match[0].length);
  }

  return rest ? [...parts, { kind: 'text', text: rest }] : parts;
}

function toInline([whole, escaped, code, image, label, href, strong, star, underscore]: RegExpExecArray, reading: Reading): Inline {
  if (escaped !== undefined) return { kind: 'text', text: escaped };
  if (code !== undefined) return { kind: 'code', text: code };
  if (image !== undefined) return { kind: 'text', text: image };
  if (strong !== undefined) return { kind: 'strong', children: parseInline(strong, reading) };
  if (label !== undefined && href !== undefined) return toLink(whole, label, href, reading);

  return { kind: 'emphasis', children: parseInline(star ?? underscore ?? '', reading) };
}

/** A policy shows what somebody wrote there. In a guide, the words stay without the link. */
function toLink(whole: string, label: string, href: string, reading: Reading): Inline {
  const address = reading.linkOf(href);

  if (address !== null) return { kind: 'link', href: address, children: parseInline(label, reading) };

  return { kind: 'text', text: reading.isGuide ? label : whole };
}
