import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { controlSummary, type LinkDraft, type RequirementDetail, type RequirementLinkView } from '../../model/api.gen.ts';
import { saveDraft, saveLink } from '../../service/requirements.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { ControlLines } from '../control/ControlLines.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Box, Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { FormFailure } from '../form/Form.tsx';
import { Picker } from '../form/Picker.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { LinkForm, type ChosenLink } from './LinkForm.tsx';

const CONTROLS = array(controlSummary);

type PartProps = { readonly detail: RequirementDetail };
/** What the person changes now: one of the links, or a new one that can begin as a draft. */
type Open = { readonly link: RequirementLinkView; readonly linked: boolean } | { readonly draft: LinkDraft | null } | null;

/** The controls behind a requirement, with what the company added, turned off or only suggests. */
export function RequirementControls({ detail }: PartProps) {
  const words = text.requirement;
  const lead = useLead();
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const { links, turnedOff, drafts } = detail;
  const present = links.flatMap(({ control }) => control ?? []);
  const gone = links.filter(({ control }) => control === null);
  const linkOf = (id: string) => links.find(({ controlId }) => controlId === id);
  const close = () => setOpen(null);

  function finish() {
    close();
    setEditing(false);
  }

  return (
    <>
      <Section title={words.needs} count={links.length || undefined}>
        {links.length === 0 && <p class="dim">{words.none}</p>}
        <ControlLines controls={present} label={words.needs} noteOf={({ id }) => strengthOf(linkOf(id))} reasonOf={({ id }) => reasonOf(linkOf(id))} />
        {gone.length > 0 && (
          <Lines label={words.gone}>
            {gone.map((link) => (
              <Line key={link.controlId} name={`gone/${link.controlId}`} start={<Mark color="empty" />} title={link.title} detail={[strengthOf(link), words.goneText, reasonOf(link)].filter(Boolean).join(', ')} end={text.status.UNKNOWN} />
            ))}
          </Lines>
        )}
      </Section>
      {turnedOff.length > 0 && (
        <Section title={words.turnedOff} count={turnedOff.length}>
          <Lines label={words.turnedOff}>
            {turnedOff.map((link) => (
              <Line key={link.controlId} name={`off/${link.controlId}`} start={<Mark color="empty" />} title={link.title} detail={decisionOf(link)} end={lead && <RowButton label={words.turnOn} name={link.title} onClick={() => setOpen({ link, linked: true })} />} />
            ))}
          </Lines>
        </Section>
      )}
      {drafts.length > 0 && (
        <Section title={words.drafts} count={drafts.length}>
          <Lines label={words.drafts}>
            {drafts.map((draft) => (
              <Line key={draft.controlId} name={`draft/${draft.controlId}`} start={<Mark color="wait" />} title={draft.title} detail={[draft.needed ? words.needed : words.helps, `${authorOf(draft)}: ${draft.reason}`].join(', ')} end={lead && <DraftButtons draft={draft} onUse={() => setOpen({ draft })} />} />
            ))}
          </Lines>
        </Section>
      )}
      {open && 'link' in open && (
        <Box>
          <TurnForm key={open.link.controlId} detail={detail} link={open.link} linked={open.linked} onClose={finish} />
        </Box>
      )}
      {open && 'draft' in open && (
        <Box>
          <NewLink key={open.draft?.controlId ?? ''} detail={detail} draft={open.draft} onClose={finish} />
        </Box>
      )}
      {editing && open === null && (
        <Box>
          <ul class="plain picked" aria-label={words.change}>
            {links.map((link) => (
              <li key={link.controlId}>
                <span>
                  {link.title} <span class="dim">{link.needed ? words.needed : words.helps}</span>
                </span>
                <button type="button" class="link quiet" onClick={() => setOpen({ link, linked: false })}>
                  {link.origin === 'XGRC' ? words.turnOff : words.remove}
                  <span class="visually-hidden"> {link.title}</span>
                </button>
              </li>
            ))}
          </ul>
          <div class="buttons">
            <button type="button" class="button button-main" onClick={() => setOpen({ draft: null })}>
              {words.add}
            </button>
            <button type="button" class="button" onClick={() => setEditing(false)}>
              {text.common.close}
            </button>
          </div>
        </Box>
      )}
      {lead && !editing && open === null && (
        <div class="buttons after-lines">
          <button type="button" class="button" onClick={() => setEditing(true)}>
            {words.change}
          </button>
        </div>
      )}
    </>
  );
}

function strengthOf(link: RequirementLinkView | undefined): string {
  return !link || link.needed ? '' : text.requirement.helps;
}

/** Who added it and why. A ready link has nobody to name. */
function reasonOf(link: RequirementLinkView | undefined): string {
  return !link || link.origin === 'XGRC' ? '' : decisionOf(link);
}

function decisionOf({ origin, person, confirmedBy, reason }: RequirementLinkView): string {
  return `${text.requirement.by(authorOf({ origin, person: person ?? '' }), confirmedBy)}: ${reason ?? ''}`;
}

/** A suggestion of NIST or an AI still has a person who recorded it. */
function authorOf({ origin, person }: Pick<LinkDraft, 'origin' | 'person'>): string {
  const from = text.requirement.origins[origin];

  return from ? `${person} (${from})` : person;
}

function RowButton({ label, name, onClick }: { readonly label: string; readonly name: string; onClick(): void }) {
  return (
    <button type="button" class="link above" onClick={onClick}>
      {label}
      <span class="visually-hidden"> {name}</span>
    </button>
  );
}

function DraftButtons({ draft, onUse }: { readonly draft: LinkDraft; onUse(): void }) {
  const words = text.requirement;
  const action = useAction();
  const drop = () => action.run(async () => void (await saveDraft(draft, { revision: draft.revision, needed: draft.needed, reason: draft.reason, closed: true })));

  return (
    <>
      <RowButton label={words.use} name={draft.title} onClick={onUse} />
      <RowButton label={words.drop} name={draft.title} onClick={() => void drop()} />
      <FormFailure failure={action.failure} />
    </>
  );
}

/** A ready link goes off and on again. One of the company goes for good. */
function TurnForm({ detail: { frameworkId, requirement }, link, linked, onClose }: PartProps & { readonly link: RequirementLinkView; readonly linked: boolean; onClose(): void }) {
  const words = text.requirement;
  const { controlId, title, origin, needed, revision } = link;
  const ready = origin === 'XGRC';
  const action = linked ? words.turnOn : ready ? words.turnOff : words.remove;

  return <ReasonForm label={words.turnWhy(action, title)} action={action} onReason={(reason) => saveLink({ frameworkId, requirementId: requirement.id, controlId }, { ready, revision, linked, needed, reason })} onClose={onClose} />;
}

function NewLink({ detail, draft, onClose }: PartProps & { readonly draft: LinkDraft | null; onClose(): void }) {
  const words = text.requirement;
  const controls = useResource(API.controls, CONTROLS).data ?? [];
  const [query, setQuery] = useState(draft?.title ?? '');
  const [controlId, setControlId] = useState(draft?.controlId ?? null);
  const { frameworkId, requirement, links, drafts } = detail;
  // One that only helps can still become one that the requirement needs.
  const free = controls.filter(({ id }) => !links.some((link) => link.controlId === id && link.needed));
  const own = links.find((link) => link.controlId === controlId && link.origin !== 'XGRC');
  const chosen: ChosenLink | null = controlId === null ? null : { frameworkId, requirementId: requirement.id, controlId, linkRevision: own?.revision ?? 0, draftRevision: drafts.find((item) => item.controlId === controlId)?.revision ?? 0 };

  return (
    <LinkForm
      chosen={chosen}
      {...(draft && { draft })}
      picker={
        draft ? (
          <p>
            <b>{draft.title}</b>
          </p>
        ) : (
          <Picker
            label={words.pick}
            items={free.map(({ id, title, area }) => ({ id, name: title, detail: area }))}
            value={query}
            onWrite={(next) => {
              setQuery(next);
              setControlId(null);
            }}
            onChoose={({ id, name }) => {
              setQuery(name);
              setControlId(id);
            }}
          />
        )
      }
      onClose={onClose}
    />
  );
}
