import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { isReasonRequired } from '../../service/amend.ts';
import { text } from '../../text/text.ts';
import { AreaField } from './Fields.tsx';

export type Why = {
  /** The question and its field, or null while nobody has to answer it. */
  readonly field: ComponentChildren;
  /** Whether the answer is still missing. Then the field says so, and nothing may be sent. */
  isMissing(): boolean;
  /** Sends with the reason, or with null when none is needed. False when the server has just asked for one. */
  send(request: (reason: string | null) => Promise<unknown>): Promise<boolean>;
};

/**
 * The reason that a second person reads. It is asked when the page knows that a change makes protection weaker.
 * Otherwise only the server knows, and then the question appears without losing anything.
 */
export function useWhy(needed = false): Why {
  const element = useRef<HTMLDivElement>(null);
  const [asked, setAsked] = useState(false);
  const [tried, setTried] = useState(false);
  const [reason, setReason] = useState('');
  const asks = asked || needed;
  const missing = asks && reason.trim() === '';

  // The person could not know it, so the question comes with the cursor and without a complaint.
  useEffect(() => {
    if (asked) element.current?.querySelector('textarea')?.focus();
  }, [asked]);

  return {
    field: asks && (
      <div ref={element}>
        <AreaField label={text.approvals.why} hint={text.approvals.whyHint} value={reason} problem={tried && missing ? text.problem.required : undefined} onChange={setReason} />
      </div>
    ),
    isMissing() {
      setTried(asks);

      return missing;
    },
    async send(request) {
      try {
        await request(asks ? reason.trim() : null);

        return true;
      } catch (cause) {
        // Somebody who has written a reason needs to read what is wrong with it.
        if (asks || !isReasonRequired(cause)) throw cause;

        setTried(false);
        setAsked(true);

        return false;
      }
    }
  };
}
