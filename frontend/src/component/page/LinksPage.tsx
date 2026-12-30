import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { linkDraft, type LinkDraft } from '../../model/api.gen.ts';
import { removeDrafts, sendLinks } from '../../service/requirements.ts';
import { say } from '../../service/toast.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { editOf, keyOf, MOST_LINKS, partsOf, toSend, versionOf, type LinkEdits } from '../../util/link-draft.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { SuggestedControl } from '../framework/SuggestedControl.tsx';

const DRAFTS = array(linkDraft);

/** What an AI or a colleague suggests. A person reads it, corrects it and sends all of it at once. */
export function LinksPage() {
  return (
    <>
      <PageTop title={text.links.title} crumbs={[[text.nav.frameworks, pathOf('frameworks')]]} here={text.links.title} />
      <Answer state={useResource(API.linkDrafts, DRAFTS)}>{(drafts) => <Suggestions drafts={drafts} />}</Answer>
    </>
  );
}

function Suggestions({ drafts }: { readonly drafts: readonly LinkDraft[] }) {
  const words = text.links;
  const lead = useLead();
  const { links, gaps } = partsOf(drafts);
  const [edits, setEdits] = useState<LinkEdits>({});
  const [marked, setMarked] = useState<readonly string[]>([]);
  const free = links.filter(({ waiting }) => !waiting);
  const chosen = free.filter((draft) => marked.includes(versionOf(draft)));
  const isAll = chosen.length === free.length;
  const toggle = (key: string) => setMarked(marked.includes(key) ? marked.filter((item) => item !== key) : [...marked, key]);

  if (drafts.length === 0)
    return (
      <p class="empty">
        {words.empty} {lead && <Link to={pathOf('ai')}>{words.askAi}</Link>}
      </p>
    );

  return (
    <>
      {lead && free.length > 1 && (
        <button type="button" class="link" onClick={() => setMarked(isAll ? [] : free.map(versionOf))}>
          {isAll ? words.chooseNone : words.chooseAll}
        </button>
      )}
      <div class="proposals">
        {[...Map.groupBy(links, ({ controlId }) => controlId)].map(([controlId, own]) => (
          <SuggestedControl key={controlId} drafts={own} editOf={(draft) => editOf(draft, edits)} marked={lead ? marked : null} onMark={toggle} onEdit={(draft, edit) => setEdits({ ...edits, [versionOf(draft)]: edit })} />
        ))}
      </div>
      {gaps.length > 0 && (
        <Section title={words.gaps} count={gaps.length}>
          <ul class="plain gaps" aria-label={words.gaps}>
            {gaps.map((gap) => (
              <Gap key={keyOf(gap)} gap={gap} removable={lead} />
            ))}
          </ul>
        </Section>
      )}
      {chosen.length > 0 && <ChosenLinks chosen={chosen} edits={edits} onDone={() => setMarked([])} />}
    </>
  );
}

function Gap({ gap, removable }: { readonly gap: LinkDraft; readonly removable: boolean }) {
  const { controlId, title, frameworkName, reason } = gap;
  const action = useAction();

  return (
    <li>
      <div>
        <Link to={pathOf('controls', { id: controlId })}>{title}</Link> <span class="dim">{frameworkName}</span>
        <p>{reason}</p>
      </div>
      {removable && (
        <button type="button" class="link quiet" disabled={action.busy} onClick={() => void action.run(() => removeDrafts([gap]))}>
          {text.links.remove}
          <span class="visually-hidden"> {title}</span>
        </button>
      )}
      <FormFailure failure={action.failure} />
    </li>
  );
}

type ChosenLinksProps = { readonly chosen: ReturnType<typeof partsOf>['links']; readonly edits: LinkEdits; onDone(): void };

function ChosenLinks({ chosen, edits, onDone }: ChosenLinksProps) {
  const words = text.links;
  const action = useAction();

  const send = () =>
    action.run(async () => {
      if (await sendLinks(toSend(chosen, edits))) say(words.sent);

      onDone();
    });
  const remove = () =>
    action.run(async () => {
      await removeDrafts(chosen);
      onDone();
    });

  return (
    <div class="chosen-bar">
      <span role="status">{words.chosen(chosen.length)}</span>
      <button type="button" class="button button-main" disabled={action.busy || chosen.length > MOST_LINKS || chosen.some((draft) => editOf(draft, edits).reason.trim() === '')} onClick={() => void send()}>
        {words.send}
      </button>
      <button type="button" class="link quiet" disabled={action.busy} onClick={() => void remove()}>
        {words.removeAll}
      </button>
      {chosen.length > MOST_LINKS && <span class="problem">{words.tooMany(MOST_LINKS)}</span>}
      <FormFailure failure={action.failure} />
    </div>
  );
}
