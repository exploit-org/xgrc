import { API, ENVELOPE_TYPE } from '../../constant/api.ts';
import { recordedObservation, type RecordedObservation } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { saveFile } from '../../util/download.ts';
import { shortName } from '../../util/name.ts';
import { itemPath } from '../../util/path.ts';
import { explainProblem } from '../../util/problem.ts';
import { pathOf } from '../../util/route.ts';
import { nameOfScope } from '../../util/scope.ts';
import { COLOR_OF } from '../../util/square.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Moment } from '../common/Day.tsx';
import { Fact, Facts, More } from '../common/Facts.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { SourceName } from '../common/Names.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { Reported } from '../common/Reported.tsx';
import { Mark } from '../common/Square.tsx';
import { Instructions } from '../finding/Instructions.tsx';

/** What a source answered, word for word, with everything that proves it. */
export function EvidencePage({ id }: { readonly id: string }) {
  return <Answer state={useResource(itemPath(API.observations, id), recordedObservation)}>{(recorded) => <Evidence recorded={recorded} />}</Answer>;
}

function Evidence({ recorded: { observation, sourceName, application, factTitle, results, recheck, sequence, hash, previousHash, keyId, envelope } }: { readonly recorded: RecordedObservation }) {
  const words = text.answer;
  const { source, fact, scope, query, finishedAt, completeness, items } = observation;
  const assetId = results.find((result) => result.assetId !== null)?.assetId;
  const file = () => saveFile(new Blob([envelope], { type: ENVELOPE_TYPE }), `${observation.id}.json`);

  return (
    <>
      <PageTop title={words.title} crumbs={[assetId ? [text.finding.toAsset, pathOf('assets', { id: assetId })] : [text.controls.title, pathOf('controls')]]} here={words.title}>
        <button type="button" class="button" onClick={file}>
          {words.download}
        </button>
      </PageTop>
      <Facts>
        <Fact name={words.source}>
          <SourceName kindName={sourceName} id={source.id} /> <Reported by={application} />
        </Fact>
        <Fact name={words.fact}>{factTitle ?? fact}</Fact>
        <Fact name={words.scope}>{nameOfScope({ kind: source.kind, kindName: sourceName, scopes: [] }, scope)}</Fact>
        <Fact name={words.time}>
          <Moment value={finishedAt} />
        </Fact>
        <Fact name={words.items}>{completeness.complete ? words.complete : words.partly(explainProblem(completeness.reason ?? '', text.sources.reasons))}</Fact>
      </Facts>
      <Section title={text.assets.asset.controls}>
        <Lines label={text.assets.asset.controls}>
          {results.map(({ checkId, controlId, title, status, failedItems }) => (
            <Line key={checkId} name={checkId} to={pathOf('controls', { id: controlId })} start={<Mark color={COLOR_OF[status]} />} title={title} detail={failedItems.map(shortName).join(', ')} end={text.status[status]} />
          ))}
        </Lines>
      </Section>
      {recheck.length > 0 && (
        <Section title={words.recheck}>
          <Instructions ways={recheck} />
        </Section>
      )}
      <Items items={items} />
      <More title={text.common.details}>
        <div class="technical">
          <code>
            {words.entry} #{sequence} {hash}
          </code>
          <code>{previousHash}</code>
          <code>
            {words.signature}: ed25519 {keyId}
          </code>
          <code>
            {fact} {scope} {query.operations.join(', ')}
          </code>
        </div>
      </More>
    </>
  );
}

function Items({ items }: { readonly items: RecordedObservation['observation']['items'] }) {
  const { shown, more } = useFold(items);

  if (items.length === 0) return null;

  return (
    <More title={`${text.answer.items} ${items.length}`}>
      {shown.map(({ id, attributes }) => (
        <div key={id} class="technical">
          <b>{id}</b>
          <code>
            {Object.entries(attributes)
              .map(([name, value]) => `${name}: ${String(value)}`)
              .join(', ')}
          </code>
        </div>
      ))}
      {more}
    </More>
  );
}
