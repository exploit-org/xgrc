import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { access as accessSchema, type Access } from '../../model/api.gen.ts';
import { useLead, type Role } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay } from '../../util/time.ts';
import { pathOfTarget } from '../../util/target.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Avatar } from '../common/Avatar.tsx';
import { Link } from '../common/Link.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { AuditorForm } from './AuditorForm.tsx';
import { IgnoredRole } from './IgnoredRole.tsx';

const ROLES: readonly Role[] = ['ADMINISTRATOR', 'LEAD', 'APPROVER', 'AUDITOR'];

/** Who may do what, since when, and what somebody decided alone. */
export function AccessTab({ tabs }: { readonly tabs: ComponentChildren }) {
  const words = text.access;

  return (
    <>
      <PageTop title={words.title} />
      {tabs}
      <IgnoredRole />
      <Answer state={useResource(API.access, accessSchema)}>
        {(access) => (
          <>
            <Roles people={access.people} />
            <Auditors auditors={access.auditors} />
            <OwnDecisions own={access.ownConfirmations} />
            <RoleChanges changes={access.changes} />
          </>
        )}
      </Answer>
    </>
  );
}

/** Each role with its people. A role that nobody has is the first thing to see. */
function Roles({ people }: { readonly people: Access['people'] }) {
  const words = text.access;

  return (
    <dl class="roles">
      {ROLES.map((role) => {
        const own = people.filter(({ roles }) => roles.includes(role));

        return (
          <div key={role}>
            <dt>
              <b>{words.roles[role]}</b>
              <span class="dim">{words.does[role]}</span>
            </dt>
            <dd>
              {own.length === 0 && <span class={role === 'AUDITOR' ? 'dim' : 'open-question'}>{words.nobody}</span>}
              {own.map(({ personId, name, since }) => (
                <span key={personId ?? name} class="role-person">
                  <Avatar name={name} />
                  {personId ? <Link to={pathOf('people', { id: personId })}>{name}</Link> : name}
                  <span class="dim">{words.since(formatDay(since))}</span>
                </span>
              ))}
            </dd>
          </div>
        );
      })}
      <div>
        <dt>
          <b>{words.employee}</b>
          <span class="dim">{words.employeeDoes}</span>
        </dt>
        <dd />
      </div>
    </dl>
  );
}

function Auditors({ auditors }: { readonly auditors: Access['auditors'] }) {
  const words = text.access;
  const lead = useLead();
  const [asking, setAsking] = useState('');

  if (auditors.length === 0) return null;

  function stateOf({ open, until }: Access['auditors'][number]): string {
    if (open && until) return words.openUntil(formatDay(until));

    return until ? words.ended(formatDay(until)) : words.closed;
  }

  return (
    <Section title={words.auditors}>
      <Lines label={words.auditors}>
        {auditors.map((auditor) => (
          <Line
            key={auditor.personId ?? auditor.name}
            name={`auditor/${auditor.personId}`}
            start={<Mark color={auditor.open ? 'ok' : 'empty'} />}
            title={auditor.name}
            detail={`${stateOf(auditor)}${auditor.open && auditor.openedBy ? `, ${words.openedBy(auditor.openedBy)}` : ''}`}
            end={
              lead &&
              auditor.personId && (
                <button type="button" class="button small" aria-expanded={asking === auditor.personId} onClick={() => setAsking(asking === auditor.personId ? '' : auditor.personId!)}>
                  {auditor.open ? text.common.change : words.open}
                </button>
              )
            }
          />
        ))}
      </Lines>
      {auditors
        .filter(({ personId }) => personId !== null && personId === asking)
        .map(({ personId, name, open, until }) => (
          <Box key={personId}>
            <AuditorForm personId={personId!} name={name} until={open ? until : null} onClose={() => setAsking('')} />
          </Box>
        ))}
    </Section>
  );
}

function OwnDecisions({ own }: { readonly own: Access['ownConfirmations'] }) {
  const words = text.access;
  const { shown, more } = useFold(own);

  return (
    <Section title={words.own} count={own.length || undefined}>
      {own.length === 0 ? (
        <p class="dim">{words.noOwn}</p>
      ) : (
        <>
          <Lines label={words.own}>
            {shown.map(({ at, person, title, reason, target }) => (
              <Line key={`${at}/${title}`} name={`own/${at}/${title}`} to={target.id === '' ? undefined : pathOfTarget(target)} start={<Avatar name={person} />} title={title} detail={`${person}: ${reason}`} end={formatDay(at)} />
            ))}
          </Lines>
          {more}
        </>
      )}
    </Section>
  );
}

function RoleChanges({ changes }: { readonly changes: Access['changes'] }) {
  const words = text.access;
  const { shown, more } = useFold(changes);
  const namesOf = (roles: readonly Role[], without: readonly Role[]) => roles.filter((role) => !without.includes(role)).map((role) => words.roles[role].toLowerCase()).join(', ');

  function stepOf({ from, to }: Access['changes'][number]): string {
    const [got, lost] = [namesOf(to, from), namesOf(from, to)];

    return [got && words.got(got), lost && words.lost(lost)].filter(Boolean).join('. ');
  }

  return (
    <Section title={words.changes}>
      {changes.length === 0 && <p class="dim">{words.noChanges}</p>}
      <Lines label={words.changes}>
        {shown.map((change) => (
          <Line key={`${change.at}/${change.name}`} name={`change/${change.at}/${change.name}`} start={<Avatar name={change.name} />} title={change.name} detail={stepOf(change)} end={formatDay(change.at)} />
        ))}
      </Lines>
      {more}
    </Section>
  );
}
