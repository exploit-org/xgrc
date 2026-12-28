const DELIMITERS = ['\t', ';', ','] as const;
const QUOTE = '"';

/** Rows of a spreadsheet as text. Excel puts tabs between cells and quotes around cells with line breaks. */
export function parseTable(text: string): readonly (readonly string[])[] {
  const delimiter = DELIMITERS.find((mark) => text.includes(mark)) ?? '\t';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  const endCell = () => {
    row.push(cell.trim());
    cell = '';
  };
  const endRow = () => {
    endCell();

    if (row.some((value) => value !== '')) rows.push(row);

    row = [];
  };

  for (let position = 0; position < text.length; position++) {
    const letter = text[position]!;

    if (quoted && letter === QUOTE && text[position + 1] === QUOTE) {
      cell += QUOTE;
      position++;
    } else if (letter === QUOTE && (quoted || cell.trim() === '')) quoted = !quoted;
    else if (quoted) cell += letter;
    else if (letter === delimiter) endCell();
    else if (letter === '\n') endRow();
    else if (letter !== '\r') cell += letter;
  }

  endRow();

  return rows;
}
