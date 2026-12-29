import type { NextStep, StepItem } from '../../model/api.gen.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { shortName } from '../../util/name.ts';
import { pathOf } from '../../util/route.ts';
import { pathOfTarget } from '../../util/target.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Link } from '../common/Link.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Ago } from '../common/Names.tsx';
import { Mark } from '../common/Square.tsx';
import { Instructions } from '../finding/Instructions.tsx';
import { RestoreStep } from './RestoreStep.tsx';

type FixItemsProps = {
  readonly step: NextStep;
  /** All places of the control, or null for lists that only say what fails. */
  readonly total: number | null;
  readonly lastReadAt: string | null;
};

/** What fails now, with the steps once for everything that is fixed in the same way. */
export function FixItems({ step: { items, itemCount, fixes, care, task, taskTemplate }, total, lastReadAt }: FixItemsProps) {
  const words = text.control;
  const lists = items.filter(isWholeList);
  const single = items.filter((item) => !isWholeList(item));
  const groups = [...Map.groupBy(single, ({ action, fixes: own }) => JSON.stringify([action, own]))];

  return (
    <>
      {firstOfEach(lists).map((item) => (
        <EmptyList key={keyOf(item)} item={item.fixes.length > 0 ? item : { ...item, fixes, care }} />
      ))}
      {single.length > 0 && (
        <p>
          <b>{total === null ? words.toFix(itemCount - lists.length) : words.failing(itemCount - lists.length, total)}</b>
        </p>
      )}
      {single.length > 0 && <Instructions ways={fixes} care={care} />}
      {groups.map(([key, group]) => (
        <FixGroup key={key} items={group} named={groups.length > 1 || group[0]!.fixes.length > 0} />
      ))}
      {single.length > 0 && taskTemplate && <RestoreStep task={task} taskTemplate={taskTemplate} />}
      {itemCount > items.length && <p class="dim">{text.common.more(itemCount - items.length)}</p>}
      {lastReadAt && (
        <p class="dim">
          {words.lastRead} <Ago value={lastReadAt} />. {words.checkedAgain}
        </p>
      )}
    </>
  );
}

/** Nothing is recorded there yet, so there is no name either. */
function isWholeList({ name }: StepItem): boolean {
  return name === '';
}

/** Several checks can miss the same first record, and one button is enough for it. */
function firstOfEach(lists: readonly StepItem[]): readonly StepItem[] {
  return [...Map.groupBy(lists, ({ target: { kind, id } }) => `${kind}/${id}`).values()].map(([first]) => first!);
}

/** The first record is missing. The button leads to the place where a person makes it. */
function EmptyList({ item: { target, action, fixes, care } }: { readonly item: StepItem }) {
  const lead = useLead();
  const isFirstReview = target.kind === 'ACCESS_REVIEW' && target.id === '';
  const path = isFirstReview && lead ? pathOf('reviews', { id: 'new' }) : pathOfTarget(target);

  return (
    <div class="fix-group">
      <p>
        <b>{action}</b>
      </p>
      <Instructions ways={fixes} care={care} />
      {path && (
        <Link class="button button-main" to={path}>
          {isFirstReview && lead ? text.reviews.start : text.common.open}
        </Link>
      )}
    </div>
  );
}

/** A review has several reviewers and no name of its own, only a number. */
function isReviewItself({ target: { kind, id }, name }: StepItem): boolean {
  return kind === 'ACCESS_REVIEW' && name === id;
}

/** One review can have several accounts that are still open. */
function keyOf({ target: { kind, id }, name, action, detail }: StepItem): string {
  return [kind, id, name, action, detail].join('/');
}

function FixGroup({ items, named }: { readonly items: readonly StepItem[]; readonly named: boolean }) {
  const { shown, more } = useFold(items);
  const { action, fixes, care } = items[0]!;

  return (
    <div class="fix-group">
      {named && <h3>{action}</h3>}
      <Instructions ways={fixes} care={care} />
      <Lines label={action}>
        {shown.map((item) => (
          <Line
            key={keyOf(item)}
            name={`fix/${keyOf(item)}`}
            to={pathOfTarget(item.target)}
            start={<Mark color={item.waiting ? 'wait' : 'bad'} />}
            title={isReviewItself(item) ? text.reviews.crumb : shortName(item.name)}
            detail={named ? item.detail : [item.action, item.detail].filter(Boolean).join(', ')}
            end={
              <>
                {item.waiting && text.control.waiting}
                {!isReviewItself(item) && <OwnerPicture owner={item.owner} asked={item.ownOwner !== null} />}
              </>
            }
          />
        ))}
      </Lines>
      {more}
    </div>
  );
}
