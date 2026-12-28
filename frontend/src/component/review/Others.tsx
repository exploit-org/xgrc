import { useState } from 'preact/hooks';
import { accessReviewDetail, type AccessReviewDetail, type OtherAccess } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { pathOfReview } from '../../service/reviews.ts';
import { text } from '../../text/text.ts';
import { hasProof, NOTHING_ATTACHED, toProofs } from '../../util/proof.ts';
import { formatDay } from '../../util/time.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Proofs, Written } from '../common/Content.tsx';
import { useFold } from '../common/Lines.tsx';
import { Box } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { AreaField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { ProofsField } from '../form/ProofsField.tsx';

const FOLD = { most: 12, first: 10 };

type OthersProps = { readonly review: AccessReviewDetail; readonly others: readonly OtherAccess[]; readonly closed: boolean; /** A link leads to this one, so its form is open. */ readonly wanted: number };

/** Systems whose accounts nobody reads. A person looks there and brings the list. */
export function Others({ review, others, closed, wanted }: OthersProps) {
  const words = text.reviews;
  const [open, setOpen] = useState(others.find(({ number, mayDo, doneAt }) => number === wanted && mayDo && !doneAt && !closed)?.number ?? null);
  const { shown, more } = useFold(others, false, FOLD);

  return (
    <>
      <ul class="lines" aria-label={words.others}>
        {shown.map((other) => {
          const { number, name, reviewer, result, proofs, doneBy, doneAt, mayDo } = other;

          return (
            <li key={number}>
              <div class="line">
                <span class="line-start">
                  <Mark color={doneAt ? 'ok' : 'wait'} />
                </span>
                <span class="line-title">{name}</span>
                <span class="line-detail">
                  {result && <Written content={result} />}
                  <Proofs proofs={proofs} />
                </span>
                <span class="line-end">
                  {doneBy && doneAt && `${doneBy.name}, ${formatDay(doneAt)}`}
                  {mayDo && !closed && !doneAt && (
                    <button type="button" class="button small" aria-expanded={open === number} onClick={() => setOpen(open === number ? null : number)}>
                      {text.task.record}
                      <span class="visually-hidden"> {name}</span>
                    </button>
                  )}
                  <OwnerPicture owner={reviewer} asked={false} />
                </span>
              </div>
              {open === number && (
                <Box>
                  <ResultForm reviewId={review.summary.id} number={number} onClose={() => setOpen(null)} />
                </Box>
              )}
            </li>
          );
        })}
      </ul>
      {more}
    </>
  );
}

function ResultForm({ reviewId, number, onClose }: { readonly reviewId: string; readonly number: number; onClose(): void }) {
  const words = text.reviews;

  return (
    <InlineForm
      initial={{ result: '', attached: NOTHING_ATTACHED }}
      check={({ result, attached }) => (result.trim() === '' || !hasProof(attached) ? text.problem.required : undefined)}
      onSave={({ result, attached }) => recordAtOnce('PUT', pathOfReview(reviewId, 'others', String(number)), accessReviewDetail, { result: result.trim(), proofs: toProofs(attached) })}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <ProofsField label={words.list} value={value.attached} problem={problem && !hasProof(value.attached) ? text.file.needed : undefined} onChange={(attached) => set({ ...value, attached })} />
          <AreaField label={words.result} placeholder={words.resultHint} value={value.result} problem={value.result.trim() === '' ? problem : undefined} onChange={(result) => set({ ...value, result })} />
        </>
      )}
    </InlineForm>
  );
}
