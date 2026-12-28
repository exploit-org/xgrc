import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { start as startSchema, type AreaId, type PersonSummary, type Start, type StartArea } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { drafts } from '../../service/application.ts';
import { startCompany } from '../../service/areas.ts';
import { openPage } from '../../service/pages.ts';
import { useUser } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { AREA_ICONS, otherSide } from '../../util/area.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { AreaPicker } from '../area/AreaPicker.tsx';
import { Answer } from '../common/Answer.tsx';
import { Avatar } from '../common/Avatar.tsx';
import { BusyLabel } from '../common/BusyLabel.tsx';
import { Icon, Logo } from '../common/Icon.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { SignOut } from '../shell/Navigation.tsx';

type Holder = { readonly personId: string; readonly name: string };
type Holders = Partial<Readonly<Record<AreaId, Holder>>>;
type Owned = StartArea & { readonly holder: Holder };

const SUMMARY = 'summary';
const DRAFT = 'start';

/** The first day: one owner for each area, and then everything usual at once. */
export function StartPage({ route }: { readonly route: Route }) {
  return (
    <main class="start" id="page" tabIndex={-1}>
      <div class="start-logo">
        <Logo />
        <span>{text.product}</span>
        <SignOut />
      </div>
      <Answer state={useResource(API.start, startSchema)}>{(start) => <Steps start={start} isSummary={route.tab === SUMMARY} />}</Answer>
    </main>
  );
}

function Steps({ start, isSummary }: { readonly start: Start; readonly isSummary: boolean }) {
  const { subject } = useUser();
  const [chosen, setChosen] = useState<Holders>(() => drafts.restore<Holders>(DRAFT, subject, {}) ?? {});
  const holders: Holders = { ...Object.fromEntries(start.areas.flatMap(({ id, owner }) => (owner?.personId ? [[id, { personId: owner.personId, name: owner.name }]] : []))), ...chosen };
  const owned = start.areas.flatMap((area): readonly Owned[] => (holders[area.id] ? [{ ...area, holder: holders[area.id]! }] : []));
  const isComplete = owned.length === start.areas.length;

  useEffect(() => drafts.keep(DRAFT, subject, chosen), [subject, chosen]);

  return isSummary && isComplete ? <Summary start={start} areas={owned} /> : <Owners start={start} holders={holders} onChoose={(id, holder) => setChosen({ ...chosen, [id]: holder })} />;
}

type OwnersProps = { readonly start: Start; readonly holders: Holders; onChoose(id: AreaId, holder: Holder): void };

function Owners({ start: { areas }, holders, onChoose }: OwnersProps) {
  const words = text.start;
  const page = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<AreaId | null>(null);
  const open = opened ?? areas.find(({ id }) => !holders[id])?.id;
  const answered = areas.filter(({ id }) => holders[id]).length;
  const isComplete = answered === areas.length;

  // The button that was pressed is gone. The keyboard goes on with the next question, or with the way on.
  useEffect(() => {
    if (answered > 0 && document.activeElement === document.body) page.current?.querySelector<HTMLElement>(isComplete ? '.start-end .button-main' : '[data-open] .pick-one:not(:disabled)')?.focus();
  }, [answered, open]);

  function choose(id: AreaId, { id: personId, name }: PersonSummary) {
    onChoose(id, { personId, name });
    setOpened(null);
  }

  return (
    <div ref={page}>
      <PageTop title={words.title} />
      <Spread areas={areas} holders={holders} />
      <ol class="area-steps">
        {areas.map((area) =>
          area.id === open ? (
            <OpenArea key={area.id} area={area} holders={holders} onChoose={(person) => choose(area.id, person)} />
          ) : (
            <li key={area.id} class="area-step">
              <button type="button" class="area-row" onClick={() => setOpened(area.id)}>
                <AreaHead area={area} />
                <span class="area-owner">
                  {holders[area.id] && (
                    <>
                      <Avatar name={holders[area.id]!.name} silent /> {holders[area.id]!.name}
                    </>
                  )}
                </span>
                <span class="area-count">{holders[area.id] && text.owners.controls(area.controls.length)}</span>
              </button>
            </li>
          )
        )}
      </ol>
      <div class="start-end">
        <button type="button" class="button button-main" disabled={!isComplete} onClick={() => openPage('home', { tab: SUMMARY })}>
          {words.continue}
        </button>
        <span class="dim" role="status">
          {words.of(answered, areas.length)}
        </span>
      </div>
    </div>
  );
}

function OpenArea({ area, holders, onChoose }: { readonly area: StartArea; readonly holders: Holders; onChoose(person: PersonSummary): void }) {
  const other = otherSide(area.id);
  const taken = other && holders[other] ? { [other]: holders[other].personId } : {};

  return (
    <li class="area-step" data-open>
      <div class="area-row">
        <AreaHead area={area} />
      </div>
      <AreaPicker areaId={area.id} name={area.name} chosen={holders[area.id]?.personId ?? null} holders={taken} suggestions={area.suggestions} onChoose={onChoose} />
    </li>
  );
}

function AreaHead({ area: { id, name, summary } }: { readonly area: StartArea }) {
  return (
    <>
      <span class="area-icon" data-area={id}>
        <Icon name={AREA_ICONS[id]} />
      </span>
      <span class="area-name">
        <b>{name}</b>
        <small>{summary}</small>
      </span>
    </>
  );
}

/** Every control as a square. It gets the color of its area with the owner, and the number says how many still have none. */
function Spread({ areas, holders }: { readonly areas: readonly StartArea[]; readonly holders: Holders }) {
  const left = areas.filter(({ id }) => !holders[id]).reduce((sum, { controls }) => sum + controls.length, 0);

  return (
    <div class="spread">
      <div aria-hidden="true">
        {areas.flatMap(({ id, controls }) => controls.map((control) => <i key={control.id} data-area={holders[id] && id} />))}
      </div>
      <p>
        <b>{left}</b> {text.start.without(left)}
      </p>
    </div>
  );
}

function Summary({ start, areas }: { readonly start: Start; readonly areas: readonly Owned[] }) {
  const words = text.start;
  const { busy, failure, run } = useAction();
  const owners = [...Map.groupBy(areas, ({ holder }) => holder.personId).values()];
  const nameIn = (id: AreaId) => areas.find((area) => area.id === id)!.holder.name;
  const begin = () =>
    run(async () => {
      await startCompany(areas.map(({ id, revision, holder }) => ({ areaId: id, revision, personId: holder.personId })));

      drafts.forget(DRAFT);
      openPage('home');
    });

  return (
    <>
      <PageTop title={words.summary} />
      <ul class="lines start-owners">
        {owners.map((own) => (
          <li key={own[0]!.holder.personId}>
            <OwnerDetails areas={own} />
          </li>
        ))}
      </ul>
      <Section title={words.after}>
        <ul class="bullets">
          <Effect count={start.tasks}>{words.tasks(start.tasks)}</Effect>
          <Effect count={start.policies}>{words.policies(start.policies)}</Effect>
          <Effect count={start.policies}>{words.blanks(start.blanks, nameIn('security'), nameIn('decisions'))}</Effect>
        </ul>
      </Section>
      <div class="start-end">
        <button type="button" class="button button-main" disabled={busy} onClick={() => void begin()}>
          <BusyLabel busy={busy} idle={words.start} active={text.common.saving} />
        </button>
        <button type="button" class="button" disabled={busy} onClick={() => openPage('home')}>
          {words.back}
        </button>
      </div>
      <FormFailure failure={failure} />
    </>
  );
}

/** What exists already is not created again, so there is nothing to say about it. */
function Effect({ count, children }: { readonly count: number; readonly children: ComponentChildren }) {
  return count > 0 ? <li>{children}</li> : null;
}

function OwnerDetails({ areas }: { readonly areas: readonly Owned[] }) {
  const { name } = areas[0]!.holder;
  const controls = areas.flatMap((area) => area.controls);

  return (
    <details>
      <summary>
        <span class="start-owner">
          <Avatar name={name} silent />
          <span>
            <b>{name}</b>
            <small>{areas.map((area) => area.name).join(', ')}</small>
          </span>
          <span class="dim">{text.owners.controls(controls.length)}</span>
        </span>
      </summary>
      <p class="control-names">
        {controls.map((control) => (
          <span key={control.id}>{control.name}</span>
        ))}
      </p>
    </details>
  );
}
