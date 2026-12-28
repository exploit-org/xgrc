import { useState } from 'preact/hooks';
import type { PolicyText, PolicyTopic, TopicAnswer } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { statementsOf } from '../../util/policy-text.ts';
import { Mark } from '../common/Square.tsx';
import { AreaField, SelectField } from '../form/Fields.tsx';

type QuestionListProps = {
  readonly topics: readonly PolicyTopic[];
  /** Sentences that the server found. They count only after a person has confirmed them. */
  readonly found: readonly TopicAnswer[];
  readonly answers: readonly TopicAnswer[];
  readonly body: PolicyText['body'];
  onChange(answers: readonly TopicAnswer[]): void;
};

export function QuestionList({ topics, found, answers, body, onChange }: QuestionListProps) {
  const words = text.policyQuestions;
  const questions = topics.flatMap((topic) => topic.questions);
  const left = questions.filter(({ id }) => !answers.some(({ questionId }) => questionId === id)).length;
  const answer = (questionId: string, place: string | null) => onChange([...answers.filter((item) => item.questionId !== questionId), ...(place ? [{ questionId, place }] : [])]);

  return (
    <div>
      <ul class="questions">
        {questions.map(({ id, text: question }) => (
          <Question
            key={id}
            question={question}
            searched={found.length > 0}
            found={found.find(({ questionId }) => questionId === id)?.place ?? null}
            answer={answers.find(({ questionId }) => questionId === id)?.place ?? null}
            body={body}
            onAnswer={(place) => answer(id, place)}
          />
        ))}
      </ul>
      <p class="hint" role="status">
        {words.left(left)}
      </p>
    </div>
  );
}

type QuestionProps = { readonly question: string; readonly searched: boolean; readonly found: string | null; readonly answer: string | null; readonly body: PolicyText['body']; onAnswer(place: string | null): void };

function Question({ question, searched, found, answer, body, onAnswer }: QuestionProps) {
  const words = text.policyQuestions;
  const [refused, setRefused] = useState(false);
  const [writing, setWriting] = useState(false);
  const offered = refused ? null : found;

  return (
    <li>
      <div class="question-top">
        <Mark color={answer ? 'ok' : 'none'} />
        <b>{question}</b>
      </div>
      {answer && <Quote body={body} place={answer} />}
      {!answer && offered && <Quote body={body} place={offered} />}
      {!answer && !offered && !writing && <p class="dim">{searched ? words.notThere : words.notYet}</p>}
      {writing ? (
        <Writing
          body={body}
          start={answer ?? ''}
          onDone={(place) => {
            onAnswer(place.trim() || null);
            setWriting(false);
          }}
        />
      ) : (
        <div class="buttons">
          {answer && <span class="dim">{words.confirmed}</span>}
          {!answer && offered && (
            <button type="button" class="button small" onClick={() => onAnswer(offered)}>
              {words.right}
            </button>
          )}
          {(answer || offered) && (
            <button
              type="button"
              class="button small"
              onClick={() => {
                onAnswer(null);
                setRefused(true);
              }}
            >
              {words.wrong}
            </button>
          )}
          {!answer && (
            <button type="button" class="button small" onClick={() => setWriting(true)}>
              {words.write}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/** In a policy with rules the place is a rule, and otherwise a sentence of the document. */
function Quote({ body, place }: { readonly body: PolicyText['body']; readonly place: string }) {
  const statement = statementsOf(body).find(({ id }) => id === place);

  return <blockquote>{statement ? `${statement.id}: ${statement.text}` : place}</blockquote>;
}

function Writing({ body, start, onDone }: { readonly body: PolicyText['body']; readonly start: string; onDone(place: string): void }) {
  const words = text.policyQuestions;
  const [place, setPlace] = useState(start);

  return (
    <div class="writing">
      {body.format === 'RULES' ? (
        <SelectField label={words.rule} value={place} empty={text.common.choose} options={statementsOf(body).map((statement) => [statement.id, `${statement.id}: ${statement.text}`])} onChange={setPlace} />
      ) : (
        <AreaField label={words.sentence} value={place} onChange={setPlace} />
      )}
      <button type="button" class="button small" onClick={() => onDone(place)}>
        {words.right}
      </button>
    </div>
  );
}
