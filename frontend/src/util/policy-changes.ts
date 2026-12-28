import type { PolicyBody, PolicyText } from '../model/api.gen.ts';
import { sectionsOf } from './policy-text.ts';

/** `before` is null for something new, and `after` is null for something that is gone. */
export type TextChange = { readonly where: string; readonly before: string | null; readonly after: string | null };

const PARAGRAPH = /\n{2,}/;

/** What differs between the version in effect and the new text. */
export function changesBetween(before: PolicyText, after: PolicyText): readonly TextChange[] {
  const old = pieces(before);
  const next = pieces(after);
  const gone = [...old].filter(([where]) => !next.has(where)).map(([where, text]) => ({ where, before: text, after: null }));
  const other = [...next]
    .filter(([where, text]) => old.get(where) !== text)
    .map(([where, text]) => ({ where, before: old.get(where) ?? null, after: text }));

  return [...other, ...gone, ...paragraphChanges(before.body, after.body)];
}

/** Everything with a name that stays the same between versions. Instructions belong to their rule. */
function pieces({ title, purpose, scope, body }: PolicyText): ReadonlyMap<string, string> {
  return new Map([
    ['title', title],
    ['purpose', purpose ?? ''],
    ['scope', scope ?? ''],
    ...(body.format === 'FILE' ? [['file', body.name] as const] : []),
    ...sectionsOf(body).flatMap((section) => [
      [section.title, section.why ?? ''] as const,
      ...section.statements.map(({ id, text, howTo }) => [id, howTo ? `${text} ${howTo.title}: ${howTo.location}` : text] as const)
    ])
  ]);
}

function paragraphChanges(before: PolicyBody, after: PolicyBody): readonly TextChange[] {
  const old = before.format === 'DOCUMENT' ? before.markdown.trim().split(PARAGRAPH) : [];
  const next = after.format === 'DOCUMENT' ? after.markdown.trim().split(PARAGRAPH) : [];

  return [
    ...old.filter((text) => !next.includes(text)).map((text) => ({ where: 'text', before: text, after: null })),
    ...next.filter((text) => !old.includes(text)).map((text) => ({ where: 'text', before: null, after: text }))
  ];
}

export type WordChange = { readonly start: string; readonly removed: string; readonly added: string; readonly end: string };

/** The words that differ in the middle of two versions of one sentence. */
export function changedWords(before: string, after: string): WordChange {
  const old = before.split(' ');
  const next = after.split(' ');
  const shortest = Math.min(old.length, next.length);
  let start = 0;
  let end = 0;

  while (start < shortest && old[start] === next[start]) start++;
  while (end < shortest - start && old.at(-1 - end) === next.at(-1 - end)) end++;

  const between = (words: readonly string[]) => words.slice(start, words.length - end).join(' ');

  return { start: old.slice(0, start).join(' '), removed: between(old), added: between(next), end: old.slice(old.length - end).join(' ') };
}
