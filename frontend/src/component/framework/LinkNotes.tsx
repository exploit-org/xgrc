import { API } from '../../constant/api.ts';
import { linkDraft, linkWork } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Link } from '../common/Link.tsx';
import { Box } from '../common/PageTop.tsx';

const DRAFTS = array(linkDraft);

/** Leads to the suggestions while there are any. */
export function DraftsNote() {
  const count = useResource(API.linkDrafts, DRAFTS).data?.length ?? 0;

  if (count === 0) return null;

  return (
    <Box>
      <Link to={pathOf('links')}>{text.links.waiting(count)}</Link>
    </Box>
  );
}

/** How much of an application still proves nothing for any framework. */
export function UnlinkedNote({ application }: { readonly application: string }) {
  const work = useResource(`${API.linkWork}?application=${encodeURIComponent(application)}`, linkWork).data;

  if (!work || work.controls === work.linked) return null;

  return (
    <Box>
      <p>{text.links.unlinked(work.controls - work.linked, work.controls)}</p>
      <Link to={work.drafts > 0 ? pathOf('links') : pathOf('ai')}>{work.drafts > 0 ? text.links.waiting(work.drafts) : text.links.askAi}</Link>
    </Box>
  );
}
