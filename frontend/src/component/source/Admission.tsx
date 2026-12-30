import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { proposed, type Source } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { explainProblem } from '../../util/problem.ts';
import { namesOfScopes } from '../../util/scope.ts';
import { useAction } from '../../util/useAction.ts';
import { Box } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';

const propose = ({ id }: Source) => record('POST', itemPath(API.sources, id, 'admission'), proposed, undefined);
const nameOf = ({ id, kindName }: Source) => `${kindName} ${id}`;
const hasRead = ({ scopes }: Source) => scopes.length > 0;

/** A new source answers, but nothing counts before a second person has seen what it reads. */
export function Admission({ source }: { readonly source: Source }) {
  const words = text.sources.admit;
  const action = useAction();

  return (
    <Box tone="ask">
      <p>
        <b>{words.title(nameOf(source))}</b>
      </p>
      <Scopes source={source} />
      {hasRead(source) && (
        <button type="button" class="button button-main" disabled={action.busy} onClick={() => void action.run(async () => void (await propose(source)))}>
          {words.propose}
        </button>
      )}
      <FormFailure failure={action.failure} />
    </Box>
  );
}

/** Several new sources in one box: all with one click, or each alone. */
export function Admissions({ sources }: { readonly sources: readonly Source[] }) {
  const words = text.sources.admit;
  const action = useAction();
  const [only] = sources;
  const ready = sources.filter(hasRead);
  const send = (chosen: readonly Source[]) =>
    void action.run(async () => {
      for (const source of chosen) await propose(source);

      say(words.sent(chosen.length));
    });

  if (!only) return null;
  if (sources.length === 1) return <Admission key={only.id} source={only} />;

  return (
    <Box tone="ask">
      <p>
        <b>{words.titleAll(sources.length)}</b>
      </p>
      <ul class="plain admissions">
        {sources.map((source) => (
          <li key={source.id}>
            <div>
              <b>{nameOf(source)}</b>
              <Scopes source={source} />
            </div>
            {hasRead(source) && (
              <button type="button" class="button small" disabled={action.busy} onClick={() => send([source])}>
                {words.propose}
                <span class="visually-hidden">: {nameOf(source)}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      {ready.length > 1 && (
        <button type="button" class="button button-main" disabled={action.busy} onClick={() => send(ready)}>
          {words.proposeAll(ready.length)}
        </button>
      )}
      <FormFailure failure={action.failure} />
    </Box>
  );
}

/** What it reads, and what it could not. The second part is what somebody would like to hide. */
export function Scopes({ source }: { readonly source: Pick<Source, 'kind' | 'kindName' | 'scopes'> }) {
  const { admit: words, reasons } = text.sources;
  const { scopes } = source;
  const missed = Map.groupBy(scopes.filter(({ complete }) => !complete), ({ problem }) => problem);

  if (scopes.length === 0) return <p class="dim">{words.nothing}</p>;

  return (
    <>
      <p>{words.reads(namesOfScopes(source, scopes))}.</p>
      {missed.size > 0 && (
        <div class="open-question">
          {words.misses}:
          <ul class="bullets">
            {[...missed].map(([problem, own]) => (
              <li key={problem}>{[namesOfScopes(source, own).join(', '), problem && explainProblem(problem, reasons)].filter(Boolean).join('. ')}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/** The last answers of a source that is turned off still count, until two people agree that they do not. */
export function Removal({ source }: { readonly source: Source }) {
  const words = text.sources.removal;
  const [asking, setAsking] = useState(false);

  return (
    <Box>
      <p>
        <b>{words.title(nameOf(source))}</b>
      </p>
      <p>{words.text}</p>
      {asking ? (
        <ReasonForm label={words.why} action={words.ask} onReason={(reason) => record('POST', itemPath(API.sources, source.id, 'removal'), proposed, { reason })} onClose={() => setAsking(false)} />
      ) : (
        <button type="button" class="button" onClick={() => setAsking(true)}>
          {words.ask}
        </button>
      )}
    </Box>
  );
}
