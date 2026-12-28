import { API } from '../constant/api.ts';
import { requirementDetail, type LinksInput, type RequirementDetail } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { record } from './application.ts';

/** @param input without links it goes back to the suggestion of the catalog */
export function saveLinks(frameworkId: string, requirementId: string, input: LinksInput): Promise<RequirementDetail | null> {
  return record('PUT', itemPath(API.requirements, frameworkId, encodeURIComponent(requirementId), 'links'), requirementDetail, input);
}
