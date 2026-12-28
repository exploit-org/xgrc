import type { ComponentChildren } from 'preact';
import { API } from '../../constant/api.ts';
import { accessReviewDetail, accessReviewDraft, type AccessReviewDraft, type OwnerInput, type OtherAccessPlace, type ReviewPlaceInput } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { openPage } from '../../service/pages.ts';
import { toInput } from '../../service/systems.ts';
import { useMyself } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { checks, problemsOf } from '../../util/check.ts';
import { FEW } from '../../util/filters.ts';
import { keyOfPlace } from '../../util/review.ts';
import { pathOf } from '../../util/route.ts';
import { useForm } from '../../util/useForm.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Folding } from '../common/Folding.tsx';
import { Icon } from '../common/Icon.tsx';
import { Link } from '../common/Link.tsx';
import { Box, PageTop } from '../common/PageTop.tsx';
import { DayField, TextField } from '../form/Fields.tsx';
import { Form } from '../form/Form.tsx';
import { PersonField } from '../form/PersonField.tsx';
import { AccountMark } from '../person/AccountMark.tsx';

type Input = { readonly dueBy: string; readonly places: readonly ReviewPlaceInput[]; readonly others: readonly OtherAccessPlace[] };

/** Everything is filled in already. Mostly a person only changes a reviewer and starts. */
export function NewReviewPage() {
  return <Answer state={useResource(`${API.accessReviews}/draft`, accessReviewDraft)}>{(draft) => <Start draft={draft} />}</Answer>;
}

function Start({ draft }: { readonly draft: AccessReviewDraft }) {
  const words = text.reviews;
  const myself = useMyself();
  const back = () => openPage('people', { tab: 'reviews' });
  const form = useForm<Input>({
    name: 'new-review',
    initial: {
      revision: 0,
      by: '',
      value: {
        dueBy: draft.dueBy,
        places: draft.places.map(({ provider, place, reviewer }) => ({ provider, place, reviewer: toInput(reviewer) })),
        others: draft.others.map(({ name, systemId, reviewer }) => ({ name, systemId, reviewer: toInput(reviewer) }))
      }
    },
    check: ({ dueBy, places, others }) => {
      const isNamed = ({ reviewer }: { readonly reviewer: OwnerInput }) => reviewer.name.trim() !== '';

      return problemsOf({
        dueBy: checks(text.problem, toDay(Date.now())).futureDay(dueBy),
        places: places.every(isNamed) ? undefined : text.problem.required,
        others: others.every((other) => isNamed(other) && other.name.trim() !== '') ? undefined : text.problem.required
      });
    },
    async save(value) {
      const { summary } = await recordAtOnce('POST', API.accessReviews, accessReviewDetail, value);

      openPage('reviews', { id: summary.id });
    },
    onCancel: back
  });
  const { value, problems, set } = form;
  const setPlace = (index: number, reviewer: OwnerInput) => set(({ places }) => ({ places: places.map((place, position) => (position === index ? { ...place, reviewer } : place)) }));
  const setOther = (index: number, part: Partial<OtherAccessPlace>) => set(({ others }) => ({ others: others.map((other, position) => (position === index ? { ...other, ...part } : other)) }));
  const others = () => (
    <ul class="review-parts">
      {value.others.map(({ name, systemId, reviewer }, index) => (
        <Part
          key={systemId ?? `own-${index}`}
          head={systemId ? <span>{name}</span> : <TextField label={<span class="visually-hidden">{words.otherName}</span>} placeholder={words.otherName} value={name} problem={name.trim() === '' ? problems.others : undefined} onChange={(next) => setOther(index, { name: next })} />}
          name={name}
          reviewer={reviewer}
          problem={problems.others}
          onReviewer={(next) => setOther(index, { reviewer: next })}
          onRemove={() => set(({ others: all }) => ({ others: all.filter((_, position) => position !== index) }))}
        />
      ))}
    </ul>
  );

  // The auditor sees them too, so nobody leaves one out without noticing.
  const notCovered = draft.others.filter(({ systemId }) => systemId !== null && !value.others.some((other) => other.systemId === systemId));

  return (
    <>
      <PageTop title={words.startTitle} crumbs={[[words.tab, pathOf('people', { tab: 'reviews' })]]} here={words.startTitle} />
      <Obstacles draft={draft} />
      <Form form={form} action={words.start} disabled={draft.unreadSources.length > 0 || draft.openReviewId !== null}>
        <DayField label={words.dueBy} value={value.dueBy} problem={problems.dueBy} onChange={(dueBy) => set({ dueBy })} />
        <fieldset>
          <legend>{words.places}</legend>
          {draft.places.length === 0 && (
            <p class="empty">
              {words.noPlaces}{' '}
              <Link class="link" to={pathOf('sources')}>
                {words.toSources}
              </Link>
            </p>
          )}
          <ul class="review-parts">
            {draft.places.map((place, index) => (
              <Part key={keyOfPlace(place)} head={<PlaceHead place={place} />} name={place.place} reviewer={value.places[index]!.reviewer} problem={problems.places} onReviewer={(reviewer) => setPlace(index, reviewer)} />
            ))}
          </ul>
        </fieldset>
        <fieldset>
          <legend>{words.others}</legend>
          {value.others.length > FEW ? (
            <Folding title={words.others} count={value.others.length}>
              {others}
            </Folding>
          ) : (
            others()
          )}
          <button type="button" class="link" onClick={() => set(({ others: all }) => ({ others: [...all, { name: '', systemId: null, reviewer: myself }] }))}>
            {words.addOther}
          </button>
          {notCovered.length > 0 && (
            <p class="open-question after-lines">
              {words.notCovered}: {notCovered.map(({ name }) => name).join(', ')}{' '}
              <button type="button" class="link quiet" onClick={() => set(({ others: all }) => ({ others: [...all, ...notCovered.map(({ name, systemId, reviewer }) => ({ name, systemId, reviewer: toInput(reviewer) }))] }))}>
                {text.common.undo}
              </button>
            </p>
          )}
        </fieldset>
      </Form>
    </>
  );
}

/** A review of half a list would prove nothing, so nobody can start before every source has answered. */
function Obstacles({ draft: { unreadSources, openReviewId } }: { readonly draft: AccessReviewDraft }) {
  const words = text.reviews;

  if (openReviewId)
    return (
      <Box tone="ask">
        <Link to={pathOf('reviews', { id: openReviewId })}>{words.openAlready}</Link>
      </Box>
    );

  if (unreadSources.length === 0) return null;

  return (
    <Box tone="bad">
      <p>
        <b>{words.unread}</b> {unreadSources.join(', ')}
      </p>
      <Link class="button" to={pathOf('sources')}>
        {words.toSources}
      </Link>
    </Box>
  );
}

function PlaceHead({ place }: { readonly place: AccessReviewDraft['places'][number] }) {
  const words = text.reviews;

  return (
    <div>
      <AccountMark account={{ ...place, state: 'ACTIVE' }} silent /> {text.people.providers[place.provider]} <span class="dim">{place.place}</span>
      <p class="dim">{[words.accounts(place.accounts), place.flagged > 0 && words.flagged(place.flagged)].filter(Boolean).join(', ')}</p>
      {place.systems.length > 0 && <p class="dim">{place.systems.map(({ name }) => name).join(', ')}</p>}
      {place.unknownRights > 0 && <p class="open-question">{words.unknownRights(place.unknownRights)}</p>}
    </div>
  );
}

type PartProps = { readonly head: ComponentChildren; readonly name: string; readonly reviewer: OwnerInput; readonly problem?: string; onReviewer(reviewer: OwnerInput): void; readonly onRemove?: () => void };

/** One place or system on the left, and who looks at it on the right. */
function Part({ head, name, reviewer, problem, onReviewer, onRemove }: PartProps) {
  return (
    <li>
      {head}
      <PersonField label={<span class="visually-hidden">{text.reviews.reviewer(name)}</span>} value={reviewer} problem={reviewer.name.trim() === '' ? problem : undefined} onChange={onReviewer} />
      {onRemove && (
        <button type="button" class="icon-button" aria-label={`${text.common.remove} ${name}`} onClick={onRemove}>
          <Icon name="close" />
        </button>
      )}
    </li>
  );
}
