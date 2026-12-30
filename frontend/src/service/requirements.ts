import { API } from '../constant/api.ts';
import { controlDetail, requirementDetail, type ControlDetail, type LinkDraftInput, type LinkInput, type RequirementDetail, type SuggestedLinksInput } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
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
