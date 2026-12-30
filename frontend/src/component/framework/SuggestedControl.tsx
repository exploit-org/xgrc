import { useState } from 'preact/hooks';
import type { LinkDraft } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { versionOf, type LinkEdit } from '../../util/link-draft.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from '../common/Link.tsx';
import { AreaField, Options } from '../form/Fields.tsx';

type SuggestedControlProps = {
  /** Of one control. */
  readonly drafts: readonly LinkDraft[];
  /** Keys of the chosen ones, or null for somebody who only reads. */
  readonly marked: readonly string[] | null;
  editOf(draft: LinkDraft): LinkEdit;
  onMark(key: string): void;
  onEdit(draft: LinkDraft, edit: LinkEdit): void;
};

/** One control with every requirement that somebody suggests for it. */
export function SuggestedControl({ drafts, marked, editOf, onMark, onEdit }: SuggestedControlProps) {
  const { controlId, title } = drafts[0]!;

  return (
    <article class="proposal">
      <h3>
        <Link to={pathOf('controls', { id: controlId })}>{title}</Link>
      </h3>
      <ul class="plain suggested" aria-label={title}>
        {drafts.map((draft) => (
          <Suggested key={versionOf(draft)} draft={draft} edit={editOf(draft)} marked={draft.waiting ? null : (marked?.includes(versionOf(draft)) ?? null)} onMark={() => onMark(versionOf(draft))} onEdit={(edit) => onEdit(draft, edit)} />
        ))}
      </ul>
    </article>
  );
}

type SuggestedProps = { readonly draft: LinkDraft; readonly edit: LinkEdit; readonly marked: boolean | null; onMark(): void; onEdit(edit: LinkEdit): void };

function Suggested({ draft, edit, marked, onMark, onEdit }: SuggestedProps) {
  const words = text.requirement;
  const [open, setOpen] = useState(false);
  const { frameworkId, frameworkName, summary, person, origin } = draft;
  const requirementId = draft.requirementId!;
  const name = `${frameworkName} ${requirementId}`;

  return (
    <li>
      {marked !== null && <input type="checkbox" checked={marked} aria-label={`${text.links.choose} ${name}`} onChange={onMark} />}
      <div>
        <p>
          <Link to={pathOf('requirements', { id: frameworkId, part: requirementId })}>{name}</Link> {summary}
        </p>
        {open && marked !== null ? (
          <div class="form">
            <Options
              label={words.strength}
              value={edit.needed ? 'needed' : 'helps'}
              options={[
                ['needed', words.needed],
                ['helps', words.helps]
              ]}
              onChange={(next) => onEdit({ ...edit, needed: next === 'needed' })}
            />
            <AreaField label={text.common.why} value={edit.reason} problem={edit.reason.trim() === '' ? text.problem.required : undefined} onChange={(reason) => onEdit({ ...edit, reason })} />
          </div>
        ) : (
          <p>
            <span class="dim">{edit.needed ? words.needed : words.helps}:</span> {edit.reason}
          </p>
        )}
        <p class="dim">
          {text.links.from(person, words.origins[origin])} {draft.waiting && <Link to={pathOf('approvals')}>{text.links.waitsForApproval}</Link>}
          {marked !== null && (
            <button type="button" class="link quiet" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? text.common.close : text.links.edit}
              <span class="visually-hidden"> {name}</span>
            </button>
          )}
        </p>
      </div>
    </li>
  );
}
