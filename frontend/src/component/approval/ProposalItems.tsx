import { API } from '../../constant/api.ts';
import { source, type FieldChange, type ProposalItem } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { array } from '../../util/schema.ts';
import { changesToShow, inOrder, isQuestion, lacksReason, sharesOf, takerOf } from '../../util/proposal.ts';
import { asSentence } from '../../util/sentence.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { useFieldWords } from '../common/FieldWords.ts';
import { TargetLink } from '../common/TargetLink.tsx';
import { Scopes } from '../source/Admission.tsx';

const SOURCES = array(source);
const DECISION = 'CONTROL_DECISION';
/** Each link has a reason of its own, also one that only comes along. */
const LINK = 'LINK';
/** The same sign as in the history. */
const NOTHING = '–';

type ProposalItemsProps = {
  readonly items: readonly ProposalItem[];
  /** How many changes stand here at most. */
  readonly limit?: number;
  /** On the page of the thing itself, its name is already the title. */
  readonly named?: boolean;
};

/** What happens after a yes: in one sentence, and then value by value. */
export function ProposalItems({ items, limit = Infinity, named = true }: ProposalItemsProps) {
  const words = text.approvals;
  const fields = useFieldWords();
  const taker = takerOf(items);
  const isShared = items.length > 1 && isQuestion({ items });
  const shares = sharesOf({ items }, limit);

  function sentenceOf({ kind, reasons, changes }: Pick<ProposalItem, 'kind' | 'reasons' | 'changes'>): string {
    const valueOf = (name: string) => changes.find(({ field }) => field === name)?.to ?? null;
    const decision = words.decisionEffects[valueOf('kind') ?? ''];

    if (kind === DECISION && decision) return decision(fields.valueOf('until', valueOf('until')) ?? '');

    const effectOf = (reason: ProposalItem['reasons'][number]) => (reason === 'ACCOUNT_RELEASED' && taker ? words.moves(taker) : words.effects[reason]);

    return reasons.length > 0 ? reasons.map(effectOf).join('. ') : words.also;
  }

  return (
    <>
      {isShared && <p class="effect">{asSentence(sentenceOf(items[0]!))}</p>}
      {inOrder(items).map(({ kind, target, name, reasons, why, changes }, index) => {
        const shown = changesToShow({ kind, name, reasons, why, changes }).slice(0, shares[index]);

        return (
          <div key={`${kind}/${target?.id}/${name}`} class="proposal-item">
            {(named || items.length > 1) && <h3><TargetLink target={target} name={name} /></h3>}
            {!isShared && <p class="effect">{asSentence(sentenceOf({ kind, reasons, changes }))}</p>}
            {kind === 'SOURCE_ADMISSION' && target ? <ReadBySource id={target.id} /> : shown.length > 0 && <Changes changes={shown} />}
            {why && (reasons.length > 0 || kind === LINK) && <blockquote>{why}</blockquote>}
            {lacksReason({ kind, target, name, reasons, why, changes }) && <p class="dim">{words.noReason}</p>}
          </div>
        );
      })}
    </>
  );
}

/** What a new source reads, and above all what it could not. */
function ReadBySource({ id }: { readonly id: string }) {
  return (
    <Answer state={useResource(API.sources, SOURCES)}>
      {(sources) => {
        const source = sources.find((item) => item.id === id);

        return source && <Scopes source={source} />;
      }}
    </Answer>
  );
}

/** What a source reads comes with an answer of its own. Nobody can say yes before it is on the screen. */
export function useIsShown(items: readonly ProposalItem[]): boolean {
  const hasSource = items.some(({ kind }) => kind === 'SOURCE_ADMISSION');
  const sources = useResource(hasSource ? API.sources : null, SOURCES);

  return !hasSource || sources.data !== null;
}

function Changes({ changes }: { readonly changes: readonly FieldChange[] }) {
  const words = useFieldWords();

  return (
    <dl class="changes">
      {changes.map(({ field, from, to }) => (
        <div key={`${field}/${to}`}>
          <dt>{words.nameOf(field)}</dt>
          <dd>
            {from !== null && (
              <>
                <del>{words.valueOf(field, from)}</del> <span aria-hidden="true">→</span>{' '}
              </>
            )}
            <ins>{words.valueOf(field, to) ?? NOTHING}</ins>
          </dd>
        </div>
      ))}
    </dl>
  );
}
