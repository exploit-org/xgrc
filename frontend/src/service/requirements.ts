import { API } from '../constant/api.ts';
import { controlDetail, linkDraft, requirementDetail, type ControlDetail, type LinkDraft, type LinkDraftInput, type LinkInput, type RemovedDrafts, type RequirementDetail, type SentLinks, type SuggestedLinksInput } from '../model/api.gen.ts';
import { MOST_REMOVED } from '../util/link-draft.ts';
import { itemPath } from '../util/path.ts';
import { array } from '../util/schema.ts';
import { record, recordAtOnce } from './application.ts';

/** One control behind one requirement. */
export type LinkPlace = { readonly frameworkId: string; readonly requirementId: string; readonly controlId: string };

const pathOfLink = (part: 'links' | 'drafts', { frameworkId, requirementId, controlId }: LinkPlace) => itemPath(API.requirements, frameworkId, encodeURIComponent(requirementId), part, controlId);

/** The answer is null while a second person has to confirm it. */
export function saveLink(place: LinkPlace, input: LinkInput): Promise<RequirementDetail | null> {
  return record('PUT', pathOfLink('links', place), requirementDetail, input);
}

/** Links one control to several requirements at once. The answer is null while a second person has to confirm them. */
export function takeSuggestions(controlId: string, input: SuggestedLinksInput): Promise<ControlDetail | null> {
  return record('POST', itemPath(API.controls, controlId, 'suggestions'), controlDetail, input);
}

/** It changes no status, so nobody has to confirm it. */
export function saveDraft(place: LinkPlace, input: LinkDraftInput): Promise<RequirementDetail> {
  return recordAtOnce('PUT', pathOfLink('drafts', place), requirementDetail, input);
}

const DRAFTS = array(linkDraft);

/** Every one of them becomes a link, or none does. The answer is null while a second person has to confirm them. */
export function sendLinks(links: SentLinks['links']): Promise<readonly LinkDraft[] | null> {
  return record('POST', `${API.linkDrafts}/submission`, DRAFTS, { links });
}

/** One part after the other, because a request takes only so many. */
export async function removeDrafts(drafts: readonly LinkDraft[]): Promise<void> {
  const chosen: RemovedDrafts['drafts'] = drafts.map(({ frameworkId, requirementId, controlId, revision }) => ({ frameworkId, requirementId, controlId, revision }));

  for (let from = 0; from < chosen.length; from += MOST_REMOVED) await recordAtOnce('POST', `${API.linkDrafts}/removal`, DRAFTS, { drafts: chosen.slice(from, from + MOST_REMOVED) });
}
