import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import type { IconName } from '../../constant/icons.ts';
import { area as areaSchema, proposals, systems as systemsSchema, type Area, type AreaId, type PersonSummary, type SystemSummary } from '../../model/api.gen.ts';
import { giveArea, openedAreas } from '../../service/areas.ts';
import { giveSystem } from '../../service/systems.ts';
import { say } from '../../service/toast.ts';
import { useLead, useUser } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { AREA_ICONS } from '../../util/area.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { ProposalCard } from '../approval/ProposalCard.tsx';
import { Answer } from '../common/Answer.tsx';
import { Avatar, isWaiting } from '../common/Avatar.tsx';
import { Icon } from '../common/Icon.tsx';
import { useFold } from '../common/Lines.tsx';
import { Section } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { PersonChoice, useOthers } from '../person/PersonChoice.tsx';
import { isUnseen } from './AreaLines.tsx';
import { AreaPicker } from './AreaPicker.tsx';
import { NotMine } from './NotMine.tsx';

const AREAS = array(areaSchema);
const FOLD = { most: 12, first: 10 };

/** @param wanted the area that a link leads to. Without an owner, its choice is open already */
export function OwnersTab({ wanted }: { readonly wanted: string }) {
  return <Answer state={useResource(API.areas, AREAS)}>{(areas) => <Owners areas={areas} wanted={wanted} />}</Answer>;
}

function Owners({ areas, wanted }: { readonly areas: readonly Area[]; readonly wanted: string }) {
  const { isOwner, roles } = useUser();
  const [open, setOpen] = useState(areas.find(({ id, owner }) => id === wanted && owner === null)?.id ?? null);
  const hasOwn = areas.some(({ mine }) => mine);
  const holders = Object.fromEntries(areas.flatMap(({ id, owner }) => (owner?.personId ? [[id, owner.personId]] : []))) as Partial<Record<AreaId, string>>;

  useEffect(() => {
    // Without it Home only says a little longer what is new.
    if (hasOwn) openedAreas().catch(() => {});
  }, [hasOwn]);

  return (
    <>
      <ul class="hands" aria-label={text.owners.areas}>
        {areas.map((area) => (
          <AreaHand key={area.id} area={area} holders={holders} open={open === area.id} onOpen={(isOpen) => setOpen(isOpen ? area.id : null)} />
        ))}
      </ul>
      {(isOwner || roles.length > 0) && <SystemHands />}
    </>
  );
}

type AreaHandProps = { readonly area: Area; readonly holders: Partial<Readonly<Record<AreaId, string>>>; readonly open: boolean; onOpen(open: boolean): void };

function AreaHand({ area, holders, open, onOpen }: AreaHandProps) {
  const words = text.owners;
  const { busy, failure, run } = useAction();
  const [refusing, setRefusing] = useState(false);
  const { id, name, summary, owner, refusal, missingRole, mine, mayChange, controls, openFindings } = area;
  const proposal = useResource(API.proposals, proposals).data?.waiting.find(({ items }) => items.some(({ target }) => target?.kind === 'AREA' && target.id === id));
  const give = (person: PersonSummary) =>
    run(async () => {
      if (await giveArea(area, person.id)) say(words.given(name, person.name));

      onOpen(false);
    });
  const notes = [isUnseen(area) && words.notSeen, owner === null && refusal && words.refused(refusal.name, refusal.reason), missingRole && words.group(text.access.roles[missingRole.role], missingRole.group)].filter((note) => typeof note === 'string');

  return (
    <Hand
      icon={AREA_ICONS[id]}
      areaId={id}
      name={name}
      summary={summary}
      who={<Who name={owner?.name ?? null} waiting={isUnseen(area)} notes={notes} />}
      buttons={
        mayChange &&
        !proposal && (
          <>
            {mine && !refusing && (
              <button type="button" class="link quiet" onClick={() => setRefusing(true)}>
                {words.notMine}
                <span class="visually-hidden">: {name}</span>
              </button>
            )}
            <button type="button" class="button small" aria-expanded={open} aria-label={owner ? words.transferOf(name) : words.chooseFor(name)} onClick={() => onOpen(!open)}>
              {owner ? words.transfer : words.choose}
            </button>
          </>
        )
      }
    >
      {proposal && <ProposalCard proposal={proposal} named={false} />}
      {refusing && mine && <NotMine area={area} onClose={() => setRefusing(false)} />}
      {open && (
        <>
          {owner && controls && <p class="dim">{words.moves(controls.length, openFindings ?? 0)}</p>}
          <AreaPicker areaId={id} name={name} chosen={owner?.personId ?? null} holders={holders} busy={busy} onChoose={(person) => void give(person)} />
          <FormFailure failure={failure} />
        </>
      )}
    </Hand>
  );
}

/** A system can have an owner of its own, who has to accept it. */
function SystemHands() {
  const found = useResource(API.systems, systemsSchema).data?.systems ?? [];
  const { shown, more } = useFold(found, false, FOLD);

  if (found.length === 0) return null;

  return (
    <Section title={text.owners.systems} count={found.length}>
      <ul class="hands" aria-label={text.owners.systems}>
        {shown.map((system) => (
          <SystemHand key={system.id} system={system} />
        ))}
      </ul>
      {more}
    </Section>
  );
}

function SystemHand({ system: { id, name, purpose, owner, ownOwner, waiting } }: { readonly system: SystemSummary }) {
  const words = text.owners;
  const lead = useLead();
  const { personId } = useUser();
  const others = useOthers(owner?.personId ?? null);
  const [open, setOpen] = useState(false);
  const mayGive = (lead || owner?.personId === personId) && !waiting;
  const give = async (to: string) => {
    if (await giveSystem(id, { personId: to, name: others.find((person) => person.id === to)?.name ?? '' }, lead)) say(text.people.handedOver);
  };

  return (
    <Hand
      icon="assets"
      name={name}
      summary={purpose ?? ''}
      who={<Who name={owner?.name ?? null} waiting={isWaiting(ownOwner)} notes={isWaiting(ownOwner) ? [text.owners.notAccepted] : []} />}
      buttons={
        mayGive && (
          <button type="button" class="button small" aria-expanded={open} aria-label={words.transferOf(name)} onClick={() => setOpen(!open)}>
            {words.transfer}
          </button>
        )
      }
    >
      {open && <PersonChoice others={others} action={text.people.giveAwayAction} hintFor={text.people.handoverText} onChoose={give} onClose={() => setOpen(false)} />}
    </Hand>
  );
}

type WhoProps = { readonly name: string | null; readonly waiting: boolean; readonly notes: readonly string[] };

function Who({ name, waiting, notes }: WhoProps) {
  return (
    <span class="hand-who">
      <Avatar name={name} waiting={waiting} silent />
      <span>
        {name ?? text.common.nobody}
        {notes.map((note) => (
          <small key={note}>{note}</small>
        ))}
      </span>
    </span>
  );
}

type HandProps = { readonly icon: IconName; readonly areaId?: AreaId; readonly name: string; readonly summary: string; readonly who: ComponentChildren; readonly buttons: ComponentChildren; readonly children: ComponentChildren };

/** One thing with its owner, and the way to somebody else right below. */
function Hand({ icon, areaId, name, summary, who, buttons, children }: HandProps) {
  return (
    <li class="hand">
      <div class="hand-line">
        <span class="area-icon" data-area={areaId}>
          <Icon name={icon} />
        </span>
        <span>
          <b>{name}</b>
          <small>{summary}</small>
        </span>
        {who}
        <span class="hand-buttons">{buttons}</span>
      </div>
      <div class="hand-to">{children}</div>
    </li>
  );
}
