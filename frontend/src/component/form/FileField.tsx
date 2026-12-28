import type { ComponentChildren, TargetedDragEvent } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { RequestFailure } from '../../model/failure.ts';
import { evidenceFile, type EvidenceFile } from '../../model/api.gen.ts';
import { api } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { toFailure } from '../../util/failure.ts';
import { ACCEPTED_FILES, formatSize, isPicture, MAX_EVIDENCE_BYTES, nameOf, needsLook, readPicture } from '../../util/file.ts';
import { Icon } from '../common/Icon.tsx';
import { Share } from '../common/Share.tsx';
import { FormFailure } from './Form.tsx';

type FileFieldProps = {
  readonly label?: ComponentChildren;
  readonly value: EvidenceFile | null;
  readonly problem?: string;
  /** What the place for the file says. */
  readonly invitation?: string;
  onChange(file: EvidenceFile | null): void;
};
/** Chosen on this computer and not sent yet. */
type Picked = { readonly file: File; readonly name: string; readonly picture: string | null };

/** One file as evidence: chosen, dropped, or pasted from the clipboard anywhere in the form. */
export function FileField({ label = text.file.label, value, problem, invitation = text.file.drop, onChange }: FileFieldProps) {
  const words = text.file;
  const field = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [share, setShare] = useState<number | null>(null);
  const [failure, setFailure] = useState<RequestFailure | null>(null);
  const [tooLarge, setTooLarge] = useState(false);
  const [over, setOver] = useState(false);
  const [held, setHeld] = useState(false);
  // An upload takes a while, and the person writes on. The answer must meet the form as it is then.
  const latest = useRef(onChange);

  latest.current = onChange;

  async function send(file: File, name: string) {
    setShare(0);
    setFailure(null);

    const answer = await api.upload(`${API.evidenceFiles}?${new URLSearchParams({ name })}`, evidenceFile, file, setShare).catch(toFailure);

    // All at once, so the form is never blocked by a file that is already there.
    setShare(null);
    setPicked(null);

    if (answer instanceof RequestFailure) setFailure(answer);
    else latest.current(answer);
  }

  async function take(file: File | undefined) {
    if (!file) return;

    const name = nameOf(file, Date.now());

    setFailure(null);
    setTooLarge(file.size > MAX_EVIDENCE_BYTES);

    if (file.size > MAX_EVIDENCE_BYTES) return;
    if (needsLook(file)) setPicked({ file, name, picture: isPicture(file) ? await readPicture(file) : null });
    else await send(file, name);
  }

  // A screenshot is pasted while the cursor is in some field around this one, and rarely in this one.
  useEffect(() => {
    const around = field.current?.closest('section, form') ?? field.current;

    if (!around || value || picked) return;

    const paste = (event: Event) => {
      const file = event instanceof ClipboardEvent ? event.clipboardData?.files[0] : undefined;

      if (!file || event.defaultPrevented) return;

      event.preventDefault();
      void take(file);
    };

    around.addEventListener('paste', paste);

    return () => around.removeEventListener('paste', paste);
  }, [value, picked]);

  // Saving now would leave out a file that the person believes is part of it.
  const unfinished = share !== null ? words.onItsWay : picked ? words.notSent : null;

  useLayoutEffect(() => {
    const form = field.current?.closest('form');

    if (!form || !unfinished) return;

    const hold = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      setHeld(true);
    };

    form.addEventListener('submit', hold, true);

    return () => {
      form.removeEventListener('submit', hold, true);
      setHeld(false);
    };
  }, [unfinished]);

  function drop(event: TargetedDragEvent<HTMLDivElement>) {
    event.preventDefault();
    setOver(false);
    void take(event.dataTransfer?.files[0]);
  }

  const wrong = tooLarge ? words.tooLarge : ((held && unfinished) || problem);

  return (
    <div
      ref={field}
      class="field file-field"
      data-over={over || undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <span class="field-label">{label}</span>
      {value && <Stored file={value} onRemove={() => onChange(null)} />}
      {!value && picked && <Look picked={picked} share={share} onSend={() => void send(picked.file, picked.name)} onCancel={() => setPicked(null)} />}
      {!value && !picked && <Chooser invitation={invitation} share={share} onFile={(file) => void take(file)} />}
      {wrong && (
        <p class="problem" role="alert">
          {wrong}
        </p>
      )}
      <FormFailure failure={failure} />
    </div>
  );
}

type ChooserProps = { readonly invitation: string; readonly share: number | null; onFile(file: File | undefined): void };

function Chooser({ invitation, share, onFile }: ChooserProps) {
  const words = text.file;
  const picker = useRef<HTMLInputElement>(null);

  return (
    <>
      <button type="button" class="drop" disabled={share !== null} onClick={() => picker.current?.click()}>
        {share === null ? <span>{invitation}</span> : <Progress share={share} />}
      </button>
      <input
        ref={picker}
        type="file"
        class="visually-hidden"
        tabIndex={-1}
        accept={ACCEPTED_FILES}
        aria-label={words.choose}
        onChange={(event) => {
          onFile(event.currentTarget.files?.[0]);
          // The same file can be chosen again after it was refused and corrected.
          event.currentTarget.value = '';
        }}
      />
    </>
  );
}

type LookProps = { readonly picked: Picked; readonly share: number | null; onSend(): void; onCancel(): void };

/** The last look before a picture leaves the computer. */
function Look({ picked: { file, name, picture }, share, onSend, onCancel }: LookProps) {
  const words = text.file;
  const ask = useRef<HTMLButtonElement>(null);

  useEffect(() => ask.current?.focus({ preventScroll: true }), []);

  return (
    <div class="file-look">
      {picture && <img src={picture} alt={name} />}
      <p>
        {name} <span class="dim">{formatSize(file.size)}</span>
      </p>
      <p>
        <b>{words.look}</b>
      </p>
      {share === null ? (
        <div class="buttons">
          <button ref={ask} type="button" class="button button-main" onClick={onSend}>
            {words.upload}
          </button>
          <button type="button" class="button" onClick={onCancel}>
            {text.common.cancel}
          </button>
        </div>
      ) : (
        <Progress share={share} />
      )}
    </div>
  );
}

function Progress({ share }: { readonly share: number }) {
  return <Share value={share} max={1} label={text.file.uploading} />;
}

/** A file that is on the server and belongs to the record as soon as the form is saved. */
export function Stored({ file: { name, hash, size }, onRemove }: { readonly file: EvidenceFile; onRemove(): void }) {
  const shown = name ?? hash.slice(0, 12);

  return (
    <p class="file-stored">
      <Icon name="files" />
      <span>
        {shown} <span class="dim">{formatSize(size)}</span>
      </span>
      <button type="button" class="icon-button" aria-label={`${text.common.remove} ${shown}`} onClick={onRemove}>
        <Icon name="close" />
      </button>
    </p>
  );
}
