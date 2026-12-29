import type { ComponentChildren } from 'preact';
import type { LinkDraft } from '../../model/api.gen.ts';
import { saveDraft, saveLink, type LinkPlace } from '../../service/requirements.ts';
import { text } from '../../text/text.ts';
import { AreaField, Options } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

/** What the form knows about the two that it links. */
export type ChosenLink = LinkPlace & { /** Of the link that the company already has between them, or 0. */ readonly linkRevision: number; /** Of the open draft, or 0. */ readonly draftRevision: number };

type LinkFormProps = {
  /** The other side of the link, or null while the person has not chosen it. */
  readonly chosen: ChosenLink | null;
  readonly draft?: LinkDraft;
  readonly picker?: ComponentChildren;
  onClose(): void;
};

const KINDS = { link: false, draft: true } as const;

/** One link with its reason. A draft changes nothing yet, and it can wait until somebody is sure. */
export function LinkForm({ chosen, draft, picker, onClose }: LinkFormProps) {
  const words = text.requirement;

  function save(needed: boolean, reason: string, asDraft: boolean): Promise<unknown> {
    if (!chosen) return Promise.resolve();
    if (asDraft) return saveDraft(chosen, { revision: chosen.draftRevision, needed, reason, closed: false });

    return saveLink(chosen, { ready: false, revision: chosen.linkRevision, linked: true, needed, reason });
  }

  return (
    <InlineForm
      initial={{ needed: draft?.needed ?? true, reason: draft?.reason ?? '', asDraft: false }}
      check={({ reason }) => (!chosen ? text.problem.choose : reason.trim() === '' ? text.problem.required : undefined)}
      onSave={({ needed, reason, asDraft }) => save(needed, reason.trim(), asDraft)}
      onClose={onClose}
    >
      {({ needed, reason, asDraft }, set, problem) => (
        <>
          {picker}
          {!chosen && problem && (
            <p class="problem" role="alert">
              {problem}
            </p>
          )}
          <Options
            label={words.strength}
            value={needed ? 'needed' : 'helps'}
            options={[
              ['needed', words.needed],
              ['helps', words.helps]
            ]}
            onChange={(next) => set({ needed: next === 'needed', reason, asDraft })}
          />
          <AreaField label={text.common.why} value={reason} problem={chosen ? problem : undefined} onChange={(next) => set({ needed, reason: next, asDraft })} />
          <Options
            label={words.saveAs}
            value={asDraft ? 'draft' : 'link'}
            options={[
              ['link', words.asLink],
              ['draft', words.asDraft]
            ]}
            onChange={(next) => set({ needed, reason, asDraft: KINDS[next] })}
          />
        </>
      )}
    </InlineForm>
  );
}
