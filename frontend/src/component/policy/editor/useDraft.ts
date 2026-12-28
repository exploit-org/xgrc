import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { API } from '../../../constant/api.ts';
import type { RequestFailure } from '../../../model/failure.ts';
import { policyDetail, type PolicyDetail, type PolicyDraftInput } from '../../../model/api.gen.ts';
import { isOutdated } from '../../../service/amend.ts';
import { api, cache, drafts } from '../../../service/application.ts';
import { storeDraft } from '../../../service/policies.ts';
import { useUser } from '../../../service/user.ts';
import { toFailure } from '../../../util/failure.ts';
import { isSame } from '../../../util/merge.ts';
import { itemPath } from '../../../util/path.ts';
import { draftOf } from '../../../util/policy.ts';
import { maySave, toDraft, type EditorValue } from '../../../util/policy-editor.ts';
import { push, redo, startHistory, undo } from '../../../util/undo.ts';

/** Long enough for a few words, short enough that nobody loses a sentence. */
const SAVE_AFTER_MS = 700;

export type SaveState = 'saved' | 'saving' | 'waiting' | 'failed';
type Theirs = { readonly revision: number; readonly value: EditorValue; readonly by: string };

export type Draft = {
  readonly value: EditorValue;
  readonly state: SaveState;
  readonly failure: RequestFailure | null;
  /** Another person has saved in the meantime. Nothing is saved until this person decides. */
  readonly conflict: Theirs | null;
  readonly mayUndo: boolean;
  readonly mayRedo: boolean;
  /** @param group changes with the same name right after each other are one step back */
  set(change: (value: EditorValue) => EditorValue, group?: string): void;
  /** Both return the text that the page shows afterwards. */
  undo(): EditorValue;
  redo(): EditorValue;
  /** Saves what is open and returns the revision, or null when that did not work. */
  flush(): Promise<number | null>;
  keepMine(): void;
  takeTheirs(): void;
};

function valueOf({ revision: _revision, ...value }: PolicyDraftInput): EditorValue {
  return value;
}

/** A policy that saves itself while somebody writes, with every step back. */
export function useDraft(policy: PolicyDetail, start: PolicyDraftInput): Draft {
  const { subject } = useUser();
  const name = `policy/${policy.id}`;
  const path = itemPath(API.policies, policy.id);
  // A text that an expired session has cut off comes back when nobody has changed the draft since.
  const first = useMemo(() => {
    const kept = drafts.restore<PolicyDraftInput>(name, subject, start);

    return kept?.revision === start.revision ? valueOf(kept) : valueOf(start);
  }, []);
  const [history, setHistory] = useState(() => startHistory(first));
  const [state, setState] = useState<SaveState>('saved');
  const [failure, setFailure] = useState<RequestFailure | null>(null);
  const [conflict, setConflict] = useState<Theirs | null>(null);
  const now = useRef({ value: first, saved: valueOf(start), revision: start.revision, blocked: false, running: Promise.resolve() });
  const value = history.present;

  now.current.value = value;

  const send = useCallback(async () => {
    const { current } = now;
    const sent = current.value;

    // Two requests at once would have the same revision, so the second one waits and then has nothing left to do.
    if (isSame(sent, current.saved) || !maySave(sent) || current.blocked) return;

    setState('saving');
    setFailure(null);

    try {
      const answer = await storeDraft(policy.id, { ...toDraft(sent), revision: current.revision });

      current.revision = answer.draft?.revision ?? current.revision;
      current.saved = sent;
      cache.set(path, answer);
      drafts.forget(name);
      setState(current.value === sent ? 'saved' : 'waiting');
    } catch (cause) {
      setState('failed');

      if (!isOutdated(cause)) return setFailure(toFailure(cause));

      current.blocked = true;
      setConflict(await readTheirs(path));
    }
  }, [policy.id]);

  const flush = useCallback(async () => {
    const { current } = now;

    current.running = current.running.then(send);
    await current.running;

    return isSame(current.value, current.saved) ? current.revision : null;
  }, [send]);

  useEffect(() => {
    // Somebody went back to what is saved already.
    if (isSame(value, now.current.saved)) {
      drafts.forget(name);
      setState((current) => (current === 'waiting' ? 'saved' : current));

      return;
    }

    drafts.keep(name, subject, { ...value, revision: now.current.revision });
    setState((current) => (current === 'saving' ? current : 'waiting'));

    const timer = setTimeout(() => void flush(), SAVE_AFTER_MS);

    return () => clearTimeout(timer);
  }, [value, flush]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!isSame(now.current.value, now.current.saved)) event.preventDefault();
    };

    window.addEventListener('beforeunload', warn);

    return () => {
      window.removeEventListener('beforeunload', warn);
      void flush().then(() => cache.changed());
    };
  }, [flush]);

  function travel(next: typeof history): EditorValue {
    setHistory(next);

    return next.present;
  }

  return {
    value,
    state,
    failure,
    conflict,
    mayUndo: history.past.length > 0,
    mayRedo: history.future.length > 0,
    set: (change, group) => setHistory((current) => push(current, change(current.present), group ?? null, Date.now())),
    undo: () => travel(undo(history)),
    redo: () => travel(redo(history)),
    flush,
    keepMine() {
      if (!conflict) return;

      now.current.revision = conflict.revision;
      now.current.blocked = false;
      setConflict(null);
      void flush();
    },
    takeTheirs() {
      if (!conflict) return;

      now.current.revision = conflict.revision;
      now.current.saved = conflict.value;
      now.current.blocked = false;
      drafts.forget(name);
      setHistory((current) => push(current, conflict.value, null, Date.now()));
      setConflict(null);
      setState('saved');
    }
  };
}

async function readTheirs(path: string): Promise<Theirs | null> {
  const latest = await api.read(path, policyDetail);
  const draft = draftOf(latest, Date.now());

  return draft && { revision: draft.revision, value: valueOf(draft), by: latest.draft?.authors.at(-1)?.name ?? latest.versions[0]?.approver.name ?? '' };
}
