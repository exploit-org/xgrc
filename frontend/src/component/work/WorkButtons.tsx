import type { WorkItem } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOfItem } from '../../util/target.ts';
import { Link } from '../common/Link.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import type { WorkRun } from './useWorkAction.ts';

type WorkButtonsProps = {
  readonly item: WorkItem;
  readonly work: WorkRun;
  /** The one thing to do next has large buttons. In a line they lie above the link of the line. */
  readonly large?: boolean;
  readonly refusing: boolean;
  onRefuse(): void;
};

/** One click does it, or leads to the page where it is done. */
export function WorkButtons({ item, work, large = false, refusing, onRefuse }: WorkButtonsProps) {
  const { title, action } = item;
  const main = large ? 'button button-main' : 'button small above';
  const path = pathOfItem(item);
  const about = <span class="visually-hidden">: {title}</span>;

  if (action.kind === 'OPEN')
    return path ? (
      <Link class={main} to={path}>
        {action.label}
        {about}
      </Link>
    ) : null;

  return (
    <>
      <button type="button" class={main} disabled={work.busy} onClick={() => void work.run()}>
        {action.label}
        {about}
      </button>
      {action.call?.operation === 'decideProposals' && (
        <button type="button" class={large ? 'button' : 'button small above'} aria-expanded={refusing} disabled={work.busy} onClick={onRefuse}>
          {text.approvals.refuse}
          {about}
        </button>
      )}
    </>
  );
}

/** What did not work, and the question that belongs to a refusal. */
export function WorkAnswer({ work, refusing, onClose }: { readonly work: WorkRun; readonly refusing: boolean; onClose(): void }) {
  return (
    <>
      <FormFailure failure={work.failure} />
      {work.notDone.length > 0 && (
        <div class="problem" role="alert">
          {text.home.someFailed(work.notDone.length)}
          <ul class="bullets">
            {work.notDone.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}
      {refusing && <ReasonForm label={text.approvals.refuseWhy} action={text.approvals.refuse} onReason={work.refuse} onClose={onClose} />}
    </>
  );
}
