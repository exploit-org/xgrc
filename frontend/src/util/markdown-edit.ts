export type Selection = { readonly text: string; readonly start: number; readonly end: number };
export type MarkKind = 'heading' | 'bold' | 'italic' | 'list' | 'numbers' | 'link';

const AROUND = { bold: '**', italic: '_' } as const;
const LINE_START = { heading: '## ', list: '- ' } as const;
const ADDRESS = 'https://';
const LIST_LINE = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/;

/** Puts the marks around the chosen words or at the start of the chosen lines, and takes them away again. */
export function mark(selection: Selection, kind: MarkKind): Selection {
  switch (kind) {
    case 'bold':
    case 'italic':
      return around(selection, AROUND[kind]);
    case 'link':
      return link(selection);
    default:
      return atLines(selection, (index) => (kind === 'numbers' ? `${index + 1}. ` : LINE_START[kind]));
  }
}

function around({ text, start, end }: Selection, sign: string): Selection {
  const size = sign.length;
  const isMarked = text.slice(Math.max(start - size, 0), start) === sign && text.slice(end, end + size) === sign;

  if (isMarked) return { text: text.slice(0, start - size) + text.slice(start, end) + text.slice(end + size), start: start - size, end: end - size };

  return { text: text.slice(0, start) + sign + text.slice(start, end) + sign + text.slice(end), start: start + size, end: end + size };
}

/** The address is chosen afterwards, so a person types over it. */
function link({ text, start, end }: Selection): Selection {
  const before = `${text.slice(0, start)}[${text.slice(start, end)}](`;

  return { text: `${before}${ADDRESS})${text.slice(end)}`, start: before.length, end: before.length + ADDRESS.length };
}

function atLines({ text, start, end }: Selection, signOf: (index: number) => string): Selection {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const next = text.indexOf('\n', end);
  const to = next === -1 ? text.length : next;
  const lines = text.slice(from, to).split('\n');
  const isMarked = lines.every((line, index) => line.startsWith(signOf(index)));
  const changed = lines.map((line, index) => (isMarked ? line.slice(signOf(index).length) : signOf(index) + line.replace(/^(?:#{1,6}|[-*+]|\d{1,3}[.)])\s+/, ''))).join('\n');
  const last = from + changed.length;

  return { text: text.slice(0, from) + changed + text.slice(to), start: start === end ? last : from, end: last };
}

/** A new line in a list starts with the next mark. An empty one ends the list. Null leaves the key to the browser. */
export function continueList({ text, start, end }: Selection): Selection | null {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const found = LIST_LINE.exec(text.slice(from, start));

  if (!found || start !== end) return null;

  const [, space = '', sign = '', words = ''] = found;

  // The empty line stays, because the next words would still belong to the list without it.
  if (words.trim() === '') return { text: `${text.slice(0, from)}\n${text.slice(end)}`, start: from + 1, end: from + 1 };

  const next = /^\d/.test(sign) ? `${Number.parseInt(sign, 10) + 1}${sign.slice(-1)}` : sign;
  const added = `\n${space}${next} `;

  return { text: text.slice(0, start) + added + text.slice(end), start: start + added.length, end: start + added.length };
}
