import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { area, method as methodSchema, personSummary, type Method, type MethodChange, type PersonSummary } from '../../model/api.gen.ts';
import { changeMethod, toMethodChange } from '../../service/method.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { FEWEST, MOST, rename, resize, setCell, type Levels } from '../../util/matrix.ts';
import { pathOf } from '../../util/route.ts';
import { certainFirst } from '../../util/person.ts';
import { array } from '../../util/schema.ts';
import { HARM_AFTER } from '../../util/impact.ts';
import { formatSpan } from '../../util/span.ts';
import { useCollected } from '../../util/useCollected.ts';
import { useResource } from '../../util/useResource.ts';
import { SendBar } from '../approval/SendBar.tsx';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { FromArea } from '../area/FromArea.tsx';
import { Answer } from '../common/Answer.tsx';
import { OwnerName } from '../common/Avatar.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { SpanField } from '../form/SpanField.tsx';
import { PersonChoice } from '../person/PersonChoice.tsx';
import { Matrix } from '../risk/Matrix.tsx';

const PEOPLE = array(personSummary);
const AREAS = array(area);
const AXES = ['likelihoods', 'impacts', 'levels'] as const;

/** The whole method on one page. Until somebody agrees, it is only a suggestion. */
export function MethodPage() {
  return <Answer state={useResource(API.method, methodSchema)}>{(method) => <MethodContent method={method} />}</Answer>;
}

type Change = (part: Partial<MethodChange>) => void;
type PartProps = { readonly method: Method; readonly mayChange: boolean; readonly onChange: Change };

function MethodContent({ method: saved }: { readonly method: Method }) {
  const words = text.method;
  const lead = useLead();
  const [open, setOpen] = useState(false);
  const collected = useCollected<MethodChange>(toMethodChange(saved));
  const { decider, classes: _classes, replacedClasses: _replaced, ...values } = collected.value;
  const method: Method = { ...saved, ...values, decider: decider && { subject: null, ...decider } };
  const mayChange = lead && saved.waiting === null;
  const deputy = useResource(API.areas, AREAS).data?.find(({ id }) => id === 'decisions')?.owner ?? null;
  // The server keeps no method without somebody who decides, so that answer comes before every other change.
  const complete = method.decider !== null || deputy !== null;
  const part: PartProps = { method, mayChange: mayChange && complete, onChange: collected.set };

  return (
    <>
      <PageTop title={words.title} crumbs={[[text.risks.title, pathOf('risks')]]} here={words.title} />
      <WaitingBox waiting={saved.waiting} locked />
      {!complete && !saved.waiting && (
        <Box tone="ask">
          <p>
            <b>{words.decider}</b>
          </p>
          <Decider {...part} mayChange={mayChange} />
        </Box>
      )}
      {method.risksToRateAgain > 0 && (
        <Box tone="ask">
          <p>
            {words.toRate(method.risksToRateAgain)} <Link to={pathOf('risks')}>{text.risks.title}</Link>
          </p>
        </Box>
      )}
      {!open && <Matrix levels={method} />}
      {open ? (
        <Box>
          <LevelsForm {...part} onClose={() => setOpen(false)} />
        </Box>
      ) : (
        part.mayChange && (
          <>
            <button type="button" class="button after-lines" onClick={() => setOpen(true)}>
              {words.own}
            </button>
          </>
        )
      )}
      <Section title={words.calm}>
        <Limit {...part} />
      </Section>
      {complete && (
        <Section title={words.decider}>
          {!method.decider && deputy && (
            <p class="after-title">
              <OwnerName owner={deputy} asked={false} /> <FromArea areaId="decisions" />
            </p>
          )}
          <Decider {...part} />
        </Section>
      )}
      <Importance {...part} />
      <OutageLimits {...part} />
      {collected.changed && <SendBar asksWhy onSend={(reason) => changeMethod(saved, { ...collected.change, reason })} onReset={collected.reset} />}
    </>
  );
}

/** The highest level is never fine, so nobody can choose it. */
function Limit({ method: { levels, acceptable }, mayChange, onChange }: PartProps) {
  return (
    <div class="choice-pair" role="group">
      {levels.slice(0, -1).map((name, index) => (
        <button key={index} type="button" class="button" aria-pressed={index === acceptable} disabled={!mayChange} onClick={() => onChange({ acceptable: index })}>
          {name}
        </button>
      ))}
    </div>
  );
}

/** Somebody who sees all risks: a leader or a person who runs security. */
function Decider({ method, mayChange, onChange }: PartProps) {
  const words = text.method;
  const [open, setOpen] = useState(false);
  const everybody = certainFirst(useResource(API.people, PEOPLE).data ?? []).filter(({ active }) => active);
  const isNear = ({ id, roles }: PersonSummary) => id === method.decider?.personId || roles.some((role) => role === 'LEAD' || role === 'APPROVER');
  // Mostly it is one of a few. Everybody else is in a list, because there can be hundreds.
  const people = everybody.filter(isNear);
  const others = everybody.filter((person) => !isNear(person));
  const choose = async (personId: string) => onChange({ decider: { personId, name: everybody.find(({ id }) => id === personId)?.name ?? '' } });

  if (!mayChange) return method.decider ? <OwnerName owner={method.decider} /> : <p class="dim">{words.nobody}</p>;

  return (
    <>
      <div class="choice-pair" role="group">
        {people.map(({ id, name }) => (
          <button key={id} type="button" class="button" aria-pressed={method.decider?.personId === id} onClick={() => void choose(id)}>
            {name}
          </button>
        ))}
        {others.length > 0 && (
          <button type="button" class="button" aria-expanded={open} onClick={() => setOpen(!open)}>
            {words.somebodyElse}
          </button>
        )}
      </div>
      {open && <PersonChoice others={others} label={words.decider} onChoose={choose} onClose={() => setOpen(false)} />}
    </>
  );
}

function LevelsForm({ method: { likelihoods, impacts, levels, matrix, acceptable }, onChange, onClose }: PartProps & { onClose(): void }) {
  const words = text.method;
  const titles = { likelihoods: words.likelihoods, impacts: words.impacts, levels: words.levelNames };
  const complete = (value: Levels) => AXES.every((axis) => value[axis].every((name) => name.trim() !== ''));

  return (
    <InlineForm<Levels> initial={{ likelihoods, impacts, levels, matrix, acceptable }} check={(value) => (complete(value) ? undefined : text.problem.required)} action={text.common.done} onSave={async (value) => onChange(value)} onClose={onClose}>
      {(value, set, problem) => (
        <>
          {AXES.map((axis) => (
            <fieldset key={axis}>
              <legend>{titles[axis]}</legend>
              <div class="names">
                {value[axis].map((name, index) => (
                  <TextField key={index} label={<span class="visually-hidden">{`${titles[axis]} ${index + 1}`}</span>} value={name} problem={name.trim() === '' ? problem : undefined} onChange={(next) => set(rename(value, axis, index, next))} />
                ))}
              </div>
              <div class="buttons">
                {value[axis].length < MOST && (
                  <button type="button" class="link quiet" onClick={() => set(resize(value, axis, value[axis].length + 1))}>
                    {words.addOne}
                  </button>
                )}
                {value[axis].length > FEWEST && (
                  <button type="button" class="link quiet" onClick={() => set(resize(value, axis, value[axis].length - 1))}>
                    {words.removeLast}
                  </button>
                )}
              </div>
            </fieldset>
          ))}
          <p>{words.matrixHint}</p>
          <Matrix levels={value} onCell={(likelihood, impact, level) => set(setCell(value, likelihood, impact, level))} />
        </>
      )}
    </InlineForm>
  );
}

/** How soon serious harm makes a system important or critical. */
function OutageLimits({ method: { downtime }, mayChange, onChange }: PartProps) {
  const words = text.recovery;
  const form = (which: keyof typeof downtime, name: string) => (close: () => void) => (
    <InlineForm<number | null>
      initial={downtime[which]}
      check={(minutes) => (minutes === null ? words.whole : isInOrder({ ...downtime, [which]: minutes }) ? undefined : words.levelOrder)}
      onSave={async (minutes) => minutes !== null && onChange({ downtime: { ...downtime, [which]: minutes } })}
      onClose={close}
    >
      {(value, set, problem) => <SpanField label={name} name={name} value={value} choices={HARM_AFTER} problem={problem} onChange={set} />}
    </InlineForm>
  );

  return (
    <Section title={words.levels}>
      <Facts>
        <Fact name={words.criticalUpTo} edit={mayChange && form('criticalUpTo', words.criticalUpTo)}>
          {formatSpan(downtime.criticalUpTo)}
        </Fact>
        <Fact name={words.importantUpTo} edit={mayChange && form('importantUpTo', words.importantUpTo)}>
          {formatSpan(downtime.importantUpTo)}
        </Fact>
      </Facts>
    </Section>
  );
}

function isInOrder({ criticalUpTo, importantUpTo }: Method['downtime']): boolean {
  return criticalUpTo < importantUpTo;
}

function Importance({ method, mayChange, onChange }: PartProps) {
  const words = text.method;

  return (
      <Section title={words.importance}>
        <Facts>
          <Fact
            name={text.assets.system.importance}
            edit={
              mayChange &&
              ((close) => (
                <InlineForm initial={method.importanceNames} check={(names) => (names.every((name) => name.trim() !== '') ? undefined : text.problem.required)} onSave={async (importanceNames) => onChange({ importanceNames })} onClose={close}>
                  {(names, set, problem) => (
                    <div class="names">
                      {names.map((name, index) => (
                        <TextField
                          key={index}
                          label={<span class="visually-hidden">{`${text.assets.system.importance} ${index + 1}`}</span>}
                          value={name}
                          problem={name.trim() === '' ? problem : undefined}
                          onChange={(next) => set(names.map((item, position) => (position === index ? next : item)))}
                        />
                      ))}
                    </div>
                  )}
                </InlineForm>
              ))
            }
          >
            {method.importanceNames.join(', ')}
          </Fact>
        </Facts>
      </Section>
  );
}
