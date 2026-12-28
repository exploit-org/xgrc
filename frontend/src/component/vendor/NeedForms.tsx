import type { Duty, EvidenceFile, VendorAssurance, VendorAssuranceInput, VendorDetail } from '../../model/api.gen.ts';
import { changeVendor, toAssuranceInput } from '../../service/vendors.ts';
import { text, type Dictionary } from '../../text/text.ts';
import { addMonths, addYear, toDay } from '../../util/calendar.ts';
import { AreaField, DayField, SelectField, TextField, YesNo } from '../form/Fields.tsx';
import { FileField } from '../form/FileField.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

export type NeedFormProps = { readonly vendor: VendorDetail; onClose(): void };

const KINDS = ['SOC2_TYPE2', 'SOC2_TYPE1', 'ISO27001', 'PENETRATION_TEST', 'QUESTIONNAIRE', 'OTHER'] as const;
/** Only these list exceptions and what the customer has to do. */
const WITH_DUTIES: readonly VendorAssurance['kind'][] = ['SOC2_TYPE2', 'SOC2_TYPE1'];
const CERTIFICATE = 'ISO27001';
const STRONG: readonly VendorAssurance['kind'][] = ['SOC2_TYPE2', CERTIFICATE];
const LONGEST_CERTIFICATE_MONTHS = 36;

/** A document has a file here, a place somewhere else, or both. */
function isStored(location: string, file: EvidenceFile | null): boolean {
  return file !== null || location.trim() !== '';
}

export function AgreementForm({ vendor, onClose }: NeedFormProps) {
  const words = text.vendors.agreement;
  const { agreement } = vendor.state;
  const today = toDay(Date.now());

  return (
    <InlineForm
      initial={{ signedOn: agreement?.signedOn ?? '', covers: agreement?.coversDataProtection ?? null, location: agreement?.location ?? '', file: agreement?.file ?? null }}
      check={({ signedOn, covers, location, file }) => (signedOn === '' || signedOn > today ? text.problem.datePast : covers === null ? text.problem.choose : isStored(location, file) ? undefined : text.file.needed)}
      onSave={({ signedOn, covers, location, file }) => changeVendor(vendor, { agreement: { signedOn, coversDataProtection: covers === true, location: location.trim() || null, fileHash: file?.hash ?? null } })}
      onClose={onClose}
    >
      {(value, set, problem) => {
        const dated = value.signedOn !== '' && value.signedOn <= today;

        return (
          <>
            <DayField label={words.signedOn} value={value.signedOn} problem={dated ? undefined : problem} onChange={(signedOn) => set({ ...value, signedOn })} />
            <YesNo label={words.covers} value={value.covers} problem={dated && value.covers === null ? problem : undefined} onChange={(covers) => set({ ...value, covers })} />
            <FileField label={text.vendors.document} value={value.file} problem={dated && value.covers !== null ? problem : undefined} onChange={(file) => set({ ...value, file })} />
            <TextField label={text.file.orLink} placeholder={words.locationHint} value={value.location} onChange={(location) => set({ ...value, location })} />
          </>
        );
      }}
    </InlineForm>
  );
}

type ReportInput = {
  readonly kind: VendorAssurance['kind'];
  readonly issuer: string;
  readonly coversUntil: string;
  readonly location: string;
  readonly file: EvidenceFile | null;
  readonly ours: boolean | null;
  readonly clean: boolean | null;
  readonly failures: string;
  readonly duties: string;
  readonly anyway: string;
};

const EMPTY_REPORT: ReportInput = { kind: 'SOC2_TYPE2', issuer: '', coversUntil: '', location: '', file: null, ours: null, clean: null, failures: '', duties: '', anyway: '' };

/** A certificate looks forward. Every other document describes a time that is over. */
function dayProblemOf({ kind, coversUntil }: Pick<ReportInput, 'kind' | 'coversUntil'>, today: string, text: Dictionary): string | undefined {
  if (coversUntil === '') return undefined;
  if (kind === CERTIFICATE) return coversUntil > addMonths(today, LONGEST_CERTIFICATE_MONTHS) ? text.vendors.report.longest : undefined;

  return coversUntil > today ? text.problem.datePast : undefined;
}

function isTooOld({ kind, coversUntil }: Pick<ReportInput, 'kind' | 'coversUntil'>, today: string): boolean {
  if (coversUntil === '') return false;

  return (kind === CERTIFICATE ? coversUntil : addYear(coversUntil)) < today;
}

/** These need a reason, because they say less about the daily work of the vendor. */
function isWeak({ kind, clean }: Pick<ReportInput, 'kind' | 'clean'>): boolean {
  return !STRONG.includes(kind) || clean === false;
}

/** A new report replaces the older one of the same kind. The history keeps both. */
export function ReportForm({ vendor, onClose }: NeedFormProps) {
  const words = text.vendors.report;
  const today = toDay(Date.now());
  const check = (value: ReportInput) => {
    if ([value.issuer, value.coversUntil].some((field) => field.trim() === '')) return text.problem.required;
    if (!isStored(value.location, value.file)) return text.file.needed;
    if (value.ours === null || value.clean === null) return text.problem.choose;

    return dayProblemOf(value, today, text) ?? (isWeak(value) && value.anyway.trim() === '' ? text.problem.required : undefined);
  };

  return (
    <InlineForm<ReportInput>
      initial={EMPTY_REPORT}
      check={check}
      onSave={(value) => changeVendor(vendor, { assurances: [toAssurance(value, vendor), ...vendor.state.assurances.filter(({ kind }) => kind !== value.kind).map(toAssuranceInput)] })}
      onClose={onClose}
    >
      {(value, set, problem) => {
        const change = (part: Partial<ReportInput>) => set({ ...value, ...part });
        const missing = (field: string) => (field.trim() === '' ? problem : undefined);

        return (
          <>
            <SelectField label={words.kind} value={value.kind} options={KINDS.map((kind) => [kind, words.kinds[kind]])} onChange={(next) => change({ kind: KINDS.find((kind) => kind === next) ?? 'OTHER' })} />
            <TextField label={words.issuer} value={value.issuer} problem={missing(value.issuer)} onChange={(issuer) => change({ issuer })} />
            <DayField label={value.kind === CERTIFICATE ? words.validUntil : words.until} value={value.coversUntil} problem={missing(value.coversUntil) ?? dayProblemOf(value, today, text)} onChange={(coversUntil) => change({ coversUntil })} />
            {isTooOld(value, today) && <p class="open-question">{words.old}</p>}
            <FileField label={text.vendors.document} value={value.file} problem={problem && !isStored(value.location, value.file) ? text.file.needed : undefined} onChange={(file) => change({ file })} />
            <TextField label={text.file.orLink} value={value.location} onChange={(location) => change({ location })} />
            <YesNo label={words.ours} value={value.ours} problem={value.ours === null ? problem : undefined} onChange={(ours) => change({ ours })} />
            {value.ours === false && <p class="open-question">{words.foreign}</p>}
            <YesNo label={words.clean} value={value.clean} problem={value.clean === null ? problem : undefined} onChange={(clean) => change({ clean })} />
            {isWeak(value) && <AreaField label={words.anyway} value={value.anyway} problem={missing(value.anyway)} onChange={(anyway) => change({ anyway })} />}
            {WITH_DUTIES.includes(value.kind) && (
              <>
                <AreaField label={words.failures} hint={words.failuresHint} value={value.failures} onChange={(failures) => change({ failures })} />
                <AreaField label={words.duties} hint={words.dutiesHint} value={value.duties} onChange={(duties) => change({ duties })} />
              </>
            )}
          </>
        );
      }}
    </InlineForm>
  );
}

function toAssurance({ kind, issuer, coversUntil, location, file, ours, clean, failures, duties, anyway }: ReportInput, vendor: VendorDetail): VendorAssuranceInput {
  const known = vendor.state.assurances.flatMap(({ reading }) => reading?.duties ?? []);
  const dutyOf = (text: string): Duty => known.find((duty) => duty.text === text) ?? { text, controlId: null, taskId: null, notForUs: null };
  const lines = duties.split('\n').map((line) => line.trim()).filter(Boolean);
  const detailed = WITH_DUTIES.includes(kind);
  const reading = { coversOurService: ours === true, cleanOpinion: clean === true, failures: detailed ? failures.trim() || null : null, duties: detailed ? lines.map(dutyOf) : [] };

  return { kind, issuer: issuer.trim(), coversUntil, proof: { location: location.trim() || null, documentHash: null, fileHash: file?.hash ?? null }, reading, acceptedReason: isWeak({ kind, clean }) ? anyway.trim() || null : null };
}

export function FallbackForm({ vendor, onClose }: NeedFormProps) {
  return (
    <InlineForm initial={vendor.state.fallback ?? ''} check={(fallback) => (fallback.trim() === '' ? text.problem.required : undefined)} onSave={(fallback) => changeVendor(vendor, { fallback: fallback.trim() })} onClose={onClose}>
      {(fallback, set, problem) => <AreaField label={text.vendors.fallback} placeholder={text.vendors.fallbackHint} value={fallback} problem={problem} onChange={set} />}
    </InlineForm>
  );
}

export function ReviewForm({ vendor, onClose }: NeedFormProps) {
  const words = text.vendors.review;
  const today = toDay(Date.now());
  const dayProblem = (day: string) => (day <= today ? text.problem.dateFuture : day > addYear(today) ? text.problem.dateYear : undefined);

  return (
    <InlineForm
      initial={{ conclusion: '', nextBy: addYear(today) }}
      check={({ conclusion, nextBy }) => (conclusion.trim() === '' ? text.problem.required : dayProblem(nextBy))}
      onSave={({ conclusion, nextBy }) => changeVendor(vendor, { newReview: { conclusion: conclusion.trim(), nextBy } })}
      onClose={onClose}
    >
      {({ conclusion, nextBy }, set, problem) => (
        <>
          <AreaField label={words.conclusion} placeholder={words.hint} value={conclusion} problem={conclusion.trim() === '' ? problem : undefined} onChange={(next) => set({ conclusion: next, nextBy })} />
          <DayField label={words.nextBy} value={nextBy} problem={dayProblem(nextBy)} onChange={(next) => set({ conclusion, nextBy: next })} />
        </>
      )}
    </InlineForm>
  );
}

export function LeaveForm({ vendor, onClose }: NeedFormProps) {
  const words = text.vendors.leaveForm;

  return (
    <InlineForm
      initial={{ endedOn: toDay(Date.now()), accessRemoved: false, dataDeleted: false, notes: '' }}
      action={text.vendors.leave}
      check={({ endedOn, notes }) => (endedOn === '' || notes.trim() === '' ? text.problem.required : endedOn > toDay(Date.now()) ? text.problem.datePast : undefined)}
      onSave={(exit) => changeVendor(vendor, { exit: { ...exit, notes: exit.notes.trim() } })}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <AreaField label={text.approvals.why} hint={text.approvals.whyHint} value={value.notes} problem={value.notes.trim() === '' ? problem : undefined} onChange={(notes) => set({ ...value, notes })} />
          <DayField label={words.endedOn} value={value.endedOn} problem={value.notes.trim() === '' && value.endedOn !== '' ? undefined : problem} onChange={(endedOn) => set({ ...value, endedOn })} />
          <YesNo label={words.access} value={value.accessRemoved} onChange={(accessRemoved) => set({ ...value, accessRemoved })} />
          <YesNo label={words.data} value={value.dataDeleted} onChange={(dataDeleted) => set({ ...value, dataDeleted })} />
        </>
      )}
    </InlineForm>
  );
}
