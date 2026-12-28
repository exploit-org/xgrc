/** One command, or several that belong together, with what a person reads before it. */
export type ShellPart = { readonly comments: readonly string[]; readonly command: string };
/** A part of a text. A place still needs a value, such as `<name of the rule>`. */
export type Piece = { readonly text: string; readonly isPlace: boolean };

const COMMENT = /^\s*#\s?/;
const HERE_DOCUMENT = /<<-?\s*(['"]?)([A-Za-z_]\w*)\1/;
/** After one of these, the command goes on in the next line. */
const GOES_ON = /(?:\\|&&|\|)\s*$/;
const BRACE = /[{}]/;
const PLACE = /(<[A-Za-z][^<>\n]*>)/;

/**
 * Takes the comments out of a shell command. In zsh a pasted comment is an error, so none may reach the clipboard.
 * A command that is not finished stays together, and a `#` inside of a here-document or of quotes is no comment.
 */
export function splitShell(content: string): readonly ShellPart[] {
  // The content of a here-document can have quotes and brackets that mean nothing to the shell.
  const parts: { comments: string[]; lines: string[]; outside: string[] }[] = [{ comments: [], lines: [], outside: [] }];
  let end: string | null = null;

  for (const line of content.split('\n')) {
    const part = parts.at(-1)!;

    if (end !== null) {
      part.lines.push(line);

      if (line.trim() === end) end = null;
    } else if (!COMMENT.test(line) || isInQuotes(part.outside)) {
      part.lines.push(line);
      part.outside.push(line);
      end = HERE_DOCUMENT.exec(line)?.[2] ?? null;
    } else if (part.lines.some((earlier) => earlier.trim() !== '') && isFinished(part.outside)) parts.push({ comments: [line.replace(COMMENT, '')], lines: [], outside: [] });
    else part.comments.push(line.replace(COMMENT, ''));
  }

  return parts.map(({ comments, lines }) => ({ comments, command: lines.join('\n').trim() })).filter(({ comments, command }) => comments.length > 0 || command !== '');
}

function isFinished(lines: readonly string[]): boolean {
  const last = lines.findLast((line) => line.trim() !== '') ?? '';

  return !GOES_ON.test(last) && scan(lines).depth <= 0;
}

function isInQuotes(lines: readonly string[]): boolean {
  return scan(lines).quote !== null;
}

/** Open quotes and open groups at the end of the lines. */
function scan(lines: readonly string[]): { readonly quote: string | null; readonly depth: number } {
  const content = lines.join('\n');
  let quote: string | null = null;
  let depth = 0;

  for (let index = 0; index < content.length; index++) {
    const letter = content[index]!;

    if (letter === '\\' && quote !== "'") index++;
    else if (quote !== null) quote = letter === quote ? null : quote;
    else if (letter === "'" || letter === '"') quote = letter;
    else if (BRACE.test(letter)) depth += letter === '{' ? 1 : -1;
  }

  return { quote, depth };
}

export function piecesOf(content: string): readonly Piece[] {
  return content
    .split(PLACE)
    .filter((text) => text !== '')
    .map((text) => ({ text, isPlace: PLACE.test(text) }));
}

/** Names of the places, each once and without the brackets. */
export function placesIn(content: string): readonly string[] {
  return [...new Set(piecesOf(content).filter(({ isPlace }) => isPlace).map(({ text }) => text.slice(1, -1)))];
}
