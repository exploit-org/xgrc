import type { HowTo, PolicyDetail, PolicySection, StatementStatus } from '../../model/api.gen.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { COLOR_OF } from '../../util/square.ts';
import { formatDay } from '../../util/time.ts';
import { Link } from '../common/Link.tsx';
import { Mark } from '../common/Square.tsx';

const TASK_PREFIX = 'task.';
const WEB_ADDRESS = /^https?:\/\//;

type RuleProofProps = { readonly policy: PolicyDetail; readonly statement: PolicySection['statements'][number]; /** Null for a text that is not in effect yet. */ readonly status: StatementStatus | undefined | null; readonly mayEdit: boolean };

/** How people follow a rule and what proves it. A rule that nobody checks says so. */
export function RuleProof({ policy, statement: { id, howTo }, status, mayEdit }: RuleProofProps) {
  return (
    <p class="proof">
      {status !== null && <Proof status={status} />}
      {howTo && <Instructions howTo={howTo} />}
      {mayEdit && (
        <Link class="link quiet" to={pathOf('policies', { id: policy.id, part: 'edit', rule: id })}>
          {text.common.change}
          <span class="visually-hidden"> {id}</span>
        </Link>
      )}
    </p>
  );
}

function Instructions({ howTo: { title, location, version, checkedOn } }: { readonly howTo: HowTo }) {
  const words = text.policies;
  const web = WEB_ADDRESS.test(location);

  return (
    <span>
      {words.how}:{' '}
      {web ? (
        <a class="link" href={location} target="_blank" rel="noopener noreferrer nofollow">
          {title}
        </a>
      ) : (
        title
      )}{' '}
      <span class="dim">{[!web && location, version, words.looked(formatDay(checkedOn))].filter(Boolean).join(', ')}</span>
    </span>
  );
}

function Proof({ status }: { readonly status: StatementStatus | undefined }) {
  const words = text.policies;
  const lead = useLead();

  if (!status?.controlId || !status.proof) return <span class="dim">{words.nobodyChecks}</span>;

  const { controlId, proof, intervalMonths, lastDoneAt } = status;

  if (controlId.startsWith(TASK_PREFIX) && intervalMonths === null)
    return (
      <span>
        <span class="open-question">{words.nobodyDoes}</span> {lead && <Link to={pathOf('new', { id: 'task', query: controlId.slice(TASK_PREFIX.length) })}>{words.plan}</Link>}
      </span>
    );

  return (
    <span>
      <Link to={pathOf('controls', { id: controlId })}>{words.proofs[proof]}</Link> {status.status && <Mark color={COLOR_OF[status.status]} />}{' '}
      {intervalMonths !== null && <span class="dim">{[words.every(intervalMonths), lastDoneAt ? words.last(formatDay(lastDoneAt)) : words.never].join(', ')}</span>}
    </span>
  );
}
