import type { DutyRuleInput, SeverityRuleInput } from '../../../src/model/api.gen.ts';

type Level = SeverityRuleInput & { readonly id: string };
type Duty = DutyRuleInput & { readonly id: string };

export type StoredRules = { readonly revision: number; readonly severities: readonly Level[]; readonly duties: readonly Duty[] };
export type StoredRetention = { readonly revision: number; readonly files: number | null; readonly incidents: number | null; readonly leavers: number | null };
