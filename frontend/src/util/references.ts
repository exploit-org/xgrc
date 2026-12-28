export type ReferencePart = { readonly text: string } | { readonly policyId: string; readonly rule: string };

/** A rule of another policy, such as "information-security#IS-5". */
const REFERENCE = /\b([a-z][a-z0-9-]{0,62})#([A-Z]{2,4}-[1-9][0-9]{0,3})\b/g;

export function splitReferences(source: string): readonly ReferencePart[] {
  const parts: ReferencePart[] = [];
  let end = 0;

  for (const match of source.matchAll(REFERENCE)) {
    const [whole, policyId = '', rule = ''] = match;

    if (match.index > end) parts.push({ text: source.slice(end, match.index) });

    parts.push({ policyId, rule });
    end = match.index + whole.length;
  }

  return end < source.length ? [...parts, { text: source.slice(end) }] : parts;
}
