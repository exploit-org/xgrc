export type Inline =
  | { readonly kind: 'text' | 'code'; readonly text: string }
  | { readonly kind: 'strong' | 'emphasis'; readonly children: readonly Inline[] }
  | { readonly kind: 'link'; readonly href: string; readonly children: readonly Inline[] };
export type Block =
  | { readonly kind: 'heading'; readonly level: number; readonly children: readonly Inline[] }
  | { readonly kind: 'paragraph' | 'quote'; readonly children: readonly Inline[] }
  | { readonly kind: 'list'; readonly ordered: boolean; readonly items: readonly (readonly Inline[])[] }
  | { readonly kind: 'code'; readonly text: string }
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

/** A small part of Markdown. HTML stays visible as text, and an image leaves only its description. */
export function parseMarkdown(source: string): readonly Block[] {
  const lines = source.replaceAll('\r\n', '\n').split('\n');
  const blocks: Block[] = [];
  let position = 0;

  while (position < lines.length) {
    const { block, next } = readBlock(lines, position);

    if (block) blocks.push(block);

    position = next;
  }

  return blocks;
}

type Read = { readonly block: Block | null; readonly next: number };

function readBlock(lines: readonly string[], start: number): Read {
  const line = lines[start]!;
  const heading = HEADING.exec(line);

  if (line.trim() === '') return { block: null, next: start + 1 };
  if (FENCE.test(line)) return readCode(lines, start);
  if (heading) return { block: { kind: 'heading', level: heading[1]!.length, children: parseInline(heading[2]!) }, next: start + 1 };
  if (LINE.test(line)) return { block: { kind: 'line' }, next: start + 1 };
  if (QUOTE.test(line)) return readQuote(lines, start);
  if (BULLET.test(line)) return readList(lines, start, BULLET, false);
  if (NUMBER.test(line)) return readList(lines, start, NUMBER, true);

  const end = endOf(lines, start + 1, (other) => !startsBlock(other));

  return { block: { kind: 'paragraph', children: parseInline(join(lines.slice(start, end))) }, next: end };
}

function readCode(lines: readonly string[], start: number): Read {
  const end = endOf(lines, start + 1, (line) => !FENCE.test(line));

  return { block: { kind: 'code', text: lines.slice(start + 1, end).join('\n') }, next: end + 1 };
}

function readQuote(lines: readonly string[], start: number): Read {
  const end = endOf(lines, start, (line) => QUOTE.test(line));

  return { block: { kind: 'quote', children: parseInline(join(lines.slice(start, end).map((line) => line.replace(QUOTE, '')))) }, next: end };
}

function readList(lines: readonly string[], start: number, marker: RegExp, ordered: boolean): Read {
  const items: string[] = [];
  let position = start;

  for (; position < lines.length; position++) {
    const line = lines[position]!;

    if (marker.test(line)) items.push(line.replace(marker, ''));
    else if (startsBlock(line)) break;
    else items.push(`${items.pop()} ${line.trim()}`);
  }

  return { block: { kind: 'list', ordered, items: items.map(parseInline) }, next: position };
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

function parseInline(source: string): readonly Inline[] {
  const parts: Inline[] = [];
  let rest = source;

  for (let match = INLINE.exec(rest); match; match = INLINE.exec(rest)) {
    if (match.index > 0) parts.push({ kind: 'text', text: rest.slice(0, match.index) });

    parts.push(toInline(match));
    rest = rest.slice(match.index + match[0].length);
  }

  return rest ? [...parts, { kind: 'text', text: rest }] : parts;
}

function toInline([whole, escaped, code, image, label, href, strong, star, underscore]: RegExpExecArray): Inline {
  if (escaped !== undefined) return { kind: 'text', text: escaped };
  if (code !== undefined) return { kind: 'code', text: code };
  if (image !== undefined) return { kind: 'text', text: image };
  if (strong !== undefined) return { kind: 'strong', children: parseInline(strong) };
  if (label !== undefined && href !== undefined) return SAFE_LINK.test(href) ? { kind: 'link', href, children: parseInline(label) } : { kind: 'text', text: whole };

  return { kind: 'emphasis', children: parseInline(star ?? underscore ?? '') };
}
