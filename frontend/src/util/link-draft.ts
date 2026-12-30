import type { LinkDraft, SentLinks } from '../model/api.gen.ts';

/** One proposal takes no more. */
export const MOST_LINKS = 500;
/** One request removes no more. */
export const MOST_REMOVED = 100;

/** What a person changed about a suggestion before sending it. */
export type LinkEdit = { readonly needed: boolean; readonly reason: string };
export type LinkEdits = Readonly<Record<string, LinkEdit>>;
type Suggestion = LinkDraft & { readonly requirementId: string };

export const keyOf = ({ frameworkId, requirementId, controlId }: Pick<LinkDraft, 'frameworkId' | 'requirementId' | 'controlId'>) => [frameworkId, requirementId ?? '-', controlId].join('/');

/** Links on one side, and on the other side controls for which nothing fits. */
export function partsOf(drafts: readonly LinkDraft[]): { readonly links: readonly Suggestion[]; readonly gaps: readonly LinkDraft[] } {
  return { links: drafts.filter((draft): draft is Suggestion => draft.requirementId !== null), gaps: drafts.filter(({ requirementId }) => requirementId === null) };
}

export function editOf(draft: LinkDraft, edits: LinkEdits): LinkEdit {
  return edits[keyOf(draft)] ?? { needed: draft.needed, reason: draft.reason };
}

/** With the changes of the person. A suggestion that changed on the server since then is refused there. */
export function toSend(links: readonly Suggestion[], edits: LinkEdits): SentLinks['links'] {
  return links.map((draft) => ({ frameworkId: draft.frameworkId, requirementId: draft.requirementId, controlId: draft.controlId, revision: draft.revision, ...editOf(draft, edits) }));
}
