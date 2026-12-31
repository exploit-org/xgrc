// Generated from openapi.yaml by `npm run generate:api`. Change the contract and not this file.
import { array, boolean, integer, nullable, number, object, oneOf, record, scalar, string, union, type Infer } from '../util/schema.ts';

export const role = /* @__PURE__ */ oneOf(['ADMINISTRATOR', 'LEAD', 'APPROVER', 'AUDITOR']);
export type Role = Infer<typeof role>;

export const personAccess = /* @__PURE__ */ object({ personId: nullable(string), name: string, roles: array(role), since: string });
export type PersonAccess = Infer<typeof personAccess>;

export const auditorAccess = /* @__PURE__ */ object({ personId: nullable(string), name: string, until: nullable(string), open: boolean, openedBy: nullable(string), openedAt: nullable(string) });
export type AuditorAccess = Infer<typeof auditorAccess>;

export const roleChange = /* @__PURE__ */ object({ at: string, name: string, from: array(role), to: array(role) });
export type RoleChange = Infer<typeof roleChange>;

export const target = /* @__PURE__ */ object({ kind: oneOf(['AREA', 'START', 'POLICY_BLANKS', 'POLICY_APPROVALS', 'PROPOSALS', 'ASSET', 'SYSTEM', 'VENDOR', 'RISK', 'POLICY', 'TASK', 'SOURCE', 'APPLICATION', 'CONTROL', 'REQUIREMENT', 'FINDING', 'COMPUTER', 'METHOD', 'APPLICABILITY', 'SCOPE', 'PERSON', 'ACCOUNTS', 'DATA', 'FRAMEWORK', 'INCIDENT', 'INCIDENT_RULES', 'RETENTION', 'HOLD', 'EVIDENCE', 'ACCESS_REVIEW']), id: string });
export type Target = Infer<typeof target>;

export const ownConfirmation = /* @__PURE__ */ object({ at: string, person: string, title: string, reason: string, target: target });
export type OwnConfirmation = Infer<typeof ownConfirmation>;

export const access = /* @__PURE__ */ object({ people: array(personAccess), auditors: array(auditorAccess), changes: array(roleChange), ownConfirmations: array(ownConfirmation) });
export type Access = Infer<typeof access>;

export const person = /* @__PURE__ */ object({ subject: string, name: string });
export type Person = Infer<typeof person>;

export const namedLink = /* @__PURE__ */ object({ id: string, name: string });
export type NamedLink = Infer<typeof namedLink>;

export const accessReviewSummary = /* @__PURE__ */ object({ id: string, startedAt: string, startedBy: person, dueBy: string, state: oneOf(['OPEN', 'OVERDUE', 'CLOSED']), accounts: integer, decided: integer, others: integer, othersDone: integer, notCovered: array(namedLink), closedAt: nullable(string), closedBy: nullable(person), toRemove: integer, removed: integer });
export type AccessReviewSummary = Infer<typeof accessReviewSummary>;

export const owner = /* @__PURE__ */ object({ personId: nullable(string), subject: nullable(string), name: string });
export type Owner = Infer<typeof owner>;

export const reviewedPlace = /* @__PURE__ */ object({ provider: string, product: string, place: string, readAt: string, unknownRights: integer, systems: array(namedLink), reviewer: owner, accounts: integer, decided: integer, kept: integer, removed: integer, flaggedLeft: integer, plainLeft: integer, mayDecide: boolean });
export type ReviewedPlace = Infer<typeof reviewedPlace>;

export const erasure = /* @__PURE__ */ object({ at: string, cause: oneOf(['REQUESTED', 'RETENTION']), months: nullable(integer) });
export type Erasure = Infer<typeof erasure>;

export const privateText = /* @__PURE__ */ object({ digest: string, text: nullable(string), erased: nullable(erasure) });
export type PrivateText = Infer<typeof privateText>;

export const evidenceFile = /* @__PURE__ */ object({ hash: string, name: nullable(string), mediaType: string, size: integer, erased: nullable(erasure) });
export type EvidenceFile = Infer<typeof evidenceFile>;

export const proof = /* @__PURE__ */ object({ location: nullable(string), file: nullable(evidenceFile) });
export type Proof = Infer<typeof proof>;

export const otherAccess = /* @__PURE__ */ object({ number: integer, name: string, systemId: nullable(string), reviewer: owner, result: nullable(privateText), proofs: array(proof), doneBy: nullable(person), doneAt: nullable(string), mayDo: boolean });
export type OtherAccess = Infer<typeof otherAccess>;

export const accessReviewDetail = /* @__PURE__ */ object({ summary: accessReviewSummary, limited: boolean, places: array(reviewedPlace), others: array(otherAccess), missingToClose: array(oneOf(['ACCOUNTS', 'OTHERS'])), mayClose: boolean });
export type AccessReviewDetail = Infer<typeof accessReviewDetail>;

export const reviewPlaceDraft = /* @__PURE__ */ object({ provider: string, product: string, place: string, readAt: string, accounts: integer, flagged: integer, unknownRights: integer, systems: array(namedLink), reviewer: owner });
export type ReviewPlaceDraft = Infer<typeof reviewPlaceDraft>;

export const otherAccessDraft = /* @__PURE__ */ object({ name: string, systemId: nullable(string), reviewer: owner });
export type OtherAccessDraft = Infer<typeof otherAccessDraft>;

export const accessReviewDraft = /* @__PURE__ */ object({ places: array(reviewPlaceDraft), others: array(otherAccessDraft), unreadSources: array(string), dueBy: string, taskId: nullable(string), openReviewId: nullable(string) });
export type AccessReviewDraft = Infer<typeof accessReviewDraft>;

export const joinedBy = /* @__PURE__ */ object({ name: string, at: string });
export type JoinedBy = Infer<typeof joinedBy>;

export const account = /* @__PURE__ */ object({ id: string, provider: string, product: string, place: string, name: string, login: string, email: string, kind: oneOf(['PERSON', 'GUEST', 'SERVICE', 'UNKNOWN']), state: oneOf(['ACTIVE', 'SUSPENDED', 'DELETED', 'GONE']), administrator: oneOf(['YES', 'NO', 'UNKNOWN']), secondFactor: oneOf(['ON', 'OFF', 'ELSEWHERE', 'UNKNOWN']), createdAt: nullable(string), lastSignInAt: nullable(string), joined: oneOf(['BY_NUMBER', 'BY_PERSON', 'FIRST', 'NOT_JOINED']), joinedBy: nullable(joinedBy) });
export type Account = Infer<typeof account>;

export const accountToAssign = /* @__PURE__ */ object({ id: string, personId: nullable(string), purpose: nullable(string), responsibleId: nullable(string) }, { reason: nullable(string) });
export type AccountToAssign = Infer<typeof accountToAssign>;

export const accountAssignments = /* @__PURE__ */ object({ accounts: array(accountToAssign) });
export type AccountAssignments = Infer<typeof accountAssignments>;

export const accountDecision = /* @__PURE__ */ object({ keep: boolean, reason: nullable(privateText), decidedBy: person, decidedAt: string });
export type AccountDecision = Infer<typeof accountDecision>;

export const accountPlace = /* @__PURE__ */ object({ provider: string, product: string, place: string, sourceId: string, readAt: string, problem: nullable(string), hidden: array(oneOf(['SECOND_FACTOR', 'LAST_SIGN_IN', 'ADMINISTRATOR'])) });
export type AccountPlace = Infer<typeof accountPlace>;

export const accountRemoval = /* @__PURE__ */ object({ account: account, person: nullable(namedLink), decidedBy: person, decidedAt: string, dueBy: string, state: oneOf(['WAITING', 'LATE', 'REMOVED']), removedAt: nullable(string) });
export type AccountRemoval = Infer<typeof accountRemoval>;

export const personSuggestion = /* @__PURE__ */ object({ personId: string, name: string, why: oneOf(['SAME_ACCOUNT', 'SAME_EMAIL', 'SAME_GITHUB_NAME']) });
export type PersonSuggestion = Infer<typeof personSuggestion>;

export const missingRole = /* @__PURE__ */ object({ role: role, group: string });
export type MissingRole = Infer<typeof missingRole>;

export const waiting = /* @__PURE__ */ object({ id: string, author: string, proposedAt: string, confirmers: array(string), missingRole: nullable(missingRole) });
export type Waiting = Infer<typeof waiting>;

export const strayAccount = /* @__PURE__ */ object({ account: account, suggestion: nullable(personSuggestion), waiting: nullable(waiting), purpose: nullable(string), responsible: nullable(owner) });
export type StrayAccount = Infer<typeof strayAccount>;

export const sharedAccount = /* @__PURE__ */ object({ account: account, purpose: nullable(string), responsible: nullable(owner), waiting: nullable(waiting) });
export type SharedAccount = Infer<typeof sharedAccount>;

export const accounts = /* @__PURE__ */ object({ strays: array(strayAccount), shared: array(sharedAccount), places: array(accountPlace) });
export type Accounts = Infer<typeof accounts>;

export const assetsInput = /* @__PURE__ */ object({ revision: integer, assetIds: array(string), keepAdding: boolean }, { reason: nullable(string) });
export type AssetsInput = Infer<typeof assetsInput>;

export const addAssetsCall = /* @__PURE__ */ object({ operation: oneOf(['addAssets']), systemId: string, body: assetsInput });
export type AddAssetsCall = Infer<typeof addAssetsCall>;

export const addUsualRisksCall = /* @__PURE__ */ object({ operation: oneOf(['addUsualRisks']) });
export type AddUsualRisksCall = Infer<typeof addUsualRisksCall>;

export const aiEntrance = /* @__PURE__ */ object({ open: boolean, clientIds: array(string), revision: integer, changedBy: nullable(string), changedAt: nullable(string), mayChange: boolean });
export type AiEntrance = Infer<typeof aiEntrance>;

export const proofStatus = /* @__PURE__ */ oneOf(['NOT_APPLICABLE', 'NOTHING_TO_CHECK', 'PROVEN', 'STALE', 'UNKNOWN', 'BROKEN']);
export type ProofStatus = Infer<typeof proofStatus>;

export const controlState = /* @__PURE__ */ object({ controlId: string, title: string, status: proofStatus });
export type ControlState = Infer<typeof controlState>;

export const linkedRisk = /* @__PURE__ */ object({ id: string, title: string, now: string, aboveLimit: boolean });
export type LinkedRisk = Infer<typeof linkedRisk>;

export const applicabilityLine = /* @__PURE__ */ object({ requirementId: string, summary: string, applies: boolean, reason: string, controls: array(controlState), risks: array(linkedRisk) });
export type ApplicabilityLine = Infer<typeof applicabilityLine>;

export const applicability = /* @__PURE__ */ object({ frameworkId: string, revision: integer, digest: string, approved: boolean, changedSinceApproval: boolean, approvedBy: nullable(person), approvedAt: nullable(string), lines: array(applicabilityLine) });
export type Applicability = Infer<typeof applicability>;

export const application = /* @__PURE__ */ object({ kind: string, name: string, known: boolean, waiting: boolean });
export type Application = Infer<typeof application>;

export const rulesDecision = /* @__PURE__ */ object({ digest: string, agreed: boolean, person: string, at: string });
export type RulesDecision = Infer<typeof rulesDecision>;

export const rulesState = /* @__PURE__ */ oneOf(['WAITING', 'IN_USE', 'EARLIER', 'DECLINED', 'UNUSABLE', 'ON_SERVER']);
export type RulesState = Infer<typeof rulesState>;

export const rulesField = /* @__PURE__ */ object({ field: oneOf(['NAME', 'VENDOR', 'TITLE', 'THINGS', 'ACCOUNTS', 'ATTRIBUTES', 'OBJECTIVE', 'TOPIC', 'NIST', 'CONTROL', 'WHY', 'SEVERITY', 'FACT', 'APPLIES_TO', 'EXPRESSION', 'PARTS', 'QUANTIFIER', 'MAX_AGE', 'WHEN_EMPTY', 'LABEL', 'ACTION', 'REMEDIATION', 'CARE', 'EXAMPLES']), before: nullable(string), after: nullable(string), weaker: boolean });
export type RulesField = Infer<typeof rulesField>;

export const rulesChange = /* @__PURE__ */ object({ change: oneOf(['ADDED', 'REMOVED', 'CHANGED']), part: oneOf(['APPLICATION', 'FACT', 'CONTROL', 'CHECK']), id: string, title: string, weaker: boolean, fields: array(rulesField) });
export type RulesChange = Infer<typeof rulesChange>;

export const rulesInstruction = /* @__PURE__ */ object({ change: oneOf(['ADDED', 'REMOVED', 'CHANGED']), id: string, title: string, repairs: boolean, name: string, language: nullable(oneOf(['SHELL', 'TERRAFORM'])), when: array(string), places: array(string), before: nullable(string), text: nullable(string) });
export type RulesInstruction = Infer<typeof rulesInstruction>;

export const offeredRules = /* @__PURE__ */ object({ digest: string, state: rulesState, sources: array(string), receivedAt: string, changes: array(rulesChange), instructions: array(rulesInstruction) });
export type OfferedRules = Infer<typeof offeredRules>;

export const rulesProblem = /* @__PURE__ */ object({ sourceId: string, problem: string, receivedAt: string });
export type RulesProblem = Infer<typeof rulesProblem>;

export const applicationRules = /* @__PURE__ */ object({ kind: string, name: string, onServer: boolean, revision: integer, inUse: nullable(rulesDecision), inUseBy: array(string), controls: array(controlState), unusable: nullable(string), offered: array(offeredRules), problems: array(rulesProblem), decisions: array(rulesDecision), mayDecide: boolean, approvers: array(string), missingRole: nullable(missingRole) });
export type ApplicationRules = Infer<typeof applicationRules>;

export const approvedPolicy = /* @__PURE__ */ object({ policyId: string, title: string, revision: integer, state: oneOf(['WAITING', 'IN_EFFECT', 'FAILED']), code: nullable(string), details: nullable(string) });
export type ApprovedPolicy = Infer<typeof approvedPolicy>;

export const areaId = /* @__PURE__ */ oneOf(['technology', 'people', 'contracts', 'security', 'decisions']);
export type AreaId = Infer<typeof areaId>;

export const areaRefusal = /* @__PURE__ */ object({ name: string, reason: string, at: string });
export type AreaRefusal = Infer<typeof areaRefusal>;

export const areaCounts = /* @__PURE__ */ object({ working: integer, broken: integer, planned: integer, unseen: integer, nothing: integer });
export type AreaCounts = Infer<typeof areaCounts>;

export const unknownReason = /* @__PURE__ */ object({ reason: oneOf(['NO_SOURCE', 'SOURCE_SILENT', 'NO_DATE', 'DATE_SET', 'NO_POLICY', 'POLICY_BLANKS', 'POLICY_WAITING', 'NOTHING_RECORDED']), dueBy: nullable(string), target: target });
export type UnknownReason = Infer<typeof unknownReason>;

export const areaControl = /* @__PURE__ */ object({ controlId: string, title: string, status: proofStatus, unknown: nullable(unknownReason) });
export type AreaControl = Infer<typeof areaControl>;

export const area = /* @__PURE__ */ object({ id: areaId, name: string, summary: string, revision: integer, owner: nullable(owner), since: nullable(string), seen: boolean, refusal: nullable(areaRefusal), missingRole: nullable(missingRole), mine: boolean, mayChange: boolean, counts: nullable(areaCounts), openFindings: nullable(integer), controls: nullable(array(areaControl)) });
export type Area = Infer<typeof area>;

export const areaSuggestion = /* @__PURE__ */ object({ personId: string, name: string, reason: oneOf(['ADMINISTRATOR', 'YOU', 'APPROVER']), places: array(string) });
export type AreaSuggestion = Infer<typeof areaSuggestion>;

export const decision = /* @__PURE__ */ object({ id: string, revision: integer, controlId: string, controlTitle: string, target: oneOf(['COMPANY', 'SYSTEM', 'ASSET']), targetId: string, targetName: string, kind: oneOf(['NOT_APPLICABLE', 'EXCEPTION', 'VOUCHED']), reason: string, until: nullable(string), overdue: boolean, closed: boolean, recordedBy: person, recordedAt: string, confirmedBy: nullable(string), waiting: nullable(waiting) });
export type Decision = Infer<typeof decision>;

export const checkAnswer = /* @__PURE__ */ object({ checkId: string, title: string, status: proofStatus, reason: nullable(string), expression: string, observationId: nullable(string), observedAt: nullable(string) });
export type CheckAnswer = Infer<typeof checkAnswer>;

export const assetControl = /* @__PURE__ */ object({ controlId: string, title: string, status: proofStatus, note: nullable(string), checkedAt: nullable(string), findingId: nullable(string), decision: nullable(decision), checks: array(checkAnswer) });
export type AssetControl = Infer<typeof assetControl>;

export const assetLocation = /* @__PURE__ */ object({ kind: string, kindName: string, account: string, accountName: nullable(string), region: nullable(string) });
export type AssetLocation = Infer<typeof assetLocation>;

export const sourceView = /* @__PURE__ */ object({ sourceId: string, kind: string, kindName: string });
export type SourceView = Infer<typeof sourceView>;

export const assetSuggestion = /* @__PURE__ */ object({ systemId: nullable(string), systemName: string, reason: string, similar: integer });
export type AssetSuggestion = Infer<typeof assetSuggestion>;

export const assetSummary = /* @__PURE__ */ object({ id: string, name: string, detail: nullable(string), types: array(oneOf(['DATABASE', 'FILE_STORE', 'SERVICE', 'SERVER', 'ENTRY_POINT', 'CODE', 'ACCOUNT', 'OTHER'])), place: string, location: assetLocation, state: oneOf(['NEW', 'IN_USE', 'NOT_SEEN', 'GONE', 'RETIRED']), sources: array(sourceView), systemId: nullable(string), owner: nullable(owner), importance: oneOf(['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL']), controls: array(controlState), suggestion: nullable(assetSuggestion), ownOwner: nullable(owner) });
export type AssetSummary = Infer<typeof assetSummary>;

export const assetRule = /* @__PURE__ */ object({ kind: oneOf(['ASSET', 'APPLICATION_TAG', 'NAME_PREFIX', 'SOURCE']), sourceId: nullable(string), value: string });
export type AssetRule = Infer<typeof assetRule>;

export const seenBy = /* @__PURE__ */ object({ sourceId: string, kind: string, kindName: string, name: string, identity: string, sees: array(string), lastSeenAt: string, silent: boolean });
export type SeenBy = Infer<typeof seenBy>;

export const assetEvent = /* @__PURE__ */ object({ at: string, kind: oneOf(['FOUND', 'SORTED', 'MOVED', 'NOT_SEEN', 'GONE', 'BACK', 'SEPARATED', 'RETIRED']), detail: nullable(string), by: nullable(string) });
export type AssetEvent = Infer<typeof assetEvent>;

export const assetDetail = /* @__PURE__ */ object({ summary: assetSummary, revision: integer, systemName: nullable(string), rule: nullable(assetRule), separate: boolean, note: nullable(string), suggestedOwner: nullable(string), controls: array(assetControl), seenBy: array(seenBy), joinedBy: nullable(string), risks: array(linkedRisk), history: array(assetEvent), waiting: nullable(waiting) });
export type AssetDetail = Infer<typeof assetDetail>;

export const assetPage = /* @__PURE__ */ object({ total: integer, assets: array(assetSummary) });
export type AssetPage = Infer<typeof assetPage>;

export const assignAccountsCall = /* @__PURE__ */ object({ operation: oneOf(['assignAccounts']), body: accountAssignments });
export type AssignAccountsCall = Infer<typeof assignAccountsCall>;

export const assignmentResult = /* @__PURE__ */ object({ id: string, done: boolean, proposal: nullable(string), code: nullable(string), details: nullable(string) });
export type AssignmentResult = Infer<typeof assignmentResult>;

export const auditPeriod = /* @__PURE__ */ object({ frameworkId: string, name: string, from: nullable(string), to: nullable(string) });
export type AuditPeriod = Infer<typeof auditPeriod>;

export const blankUse = /* @__PURE__ */ object({ policyId: string, policyTitle: string, statementId: nullable(string) });
export type BlankUse = Infer<typeof blankUse>;

export const fieldChange = /* @__PURE__ */ object({ field: string, from: nullable(string), to: nullable(string) });
export type FieldChange = Infer<typeof fieldChange>;

export const change = /* @__PURE__ */ object({ at: string, by: string, changes: array(fieldChange), confirmedBy: nullable(string) });
export type Change = Infer<typeof change>;

export const computerChange = /* @__PURE__ */ object({ revision: integer, model: string, serialNumber: string, issuedOn: nullable(string), returnedOn: nullable(string), wipedOn: nullable(string), holderId: nullable(string) });
export type ComputerChange = Infer<typeof computerChange>;

export const changeComputerCall = /* @__PURE__ */ object({ operation: oneOf(['changeComputer']), computerId: string, body: computerChange });
export type ChangeComputerCall = Infer<typeof changeComputerCall>;

export const checkpoint = /* @__PURE__ */ object({ sequence: integer, hash: string, createdAt: string, timestamped: boolean });
export type Checkpoint = Infer<typeof checkpoint>;

export const clockDoubt = /* @__PURE__ */ object({ problem: oneOf(['JUMPED', 'LEDGER_AHEAD']), clock: string, compared: string });
export type ClockDoubt = Infer<typeof clockDoubt>;

export const computer = /* @__PURE__ */ object({ id: string, revision: integer, model: string, serialNumber: string, holder: nullable(owner), issuedOn: nullable(string), returnedOn: nullable(string), wipedOn: nullable(string), recordedBy: person, recordedAt: string, sequence: integer, holderWorksHere: boolean });
export type Computer = Infer<typeof computer>;

export const computerReading = /* @__PURE__ */ object({ sourceId: string, tool: string, platform: oneOf(['macos', 'windows', 'linux', 'chromeos', 'unknown']), osVersion: string, osAccepted: oneOf(['yes', 'no', 'unknown']), diskEncryption: oneOf(['on', 'off', 'unknown']), screenLock: oneOf(['on', 'off', 'unknown']), lastContactAt: nullable(string), silent: boolean });
export type ComputerReading = Infer<typeof computerReading>;

export const contentUse = /* @__PURE__ */ object({ target: target, name: string, at: string });
export type ContentUse = Infer<typeof contentUse>;

export const controlCounts = /* @__PURE__ */ object({ works: integer, fails: integer, stale: integer, unknown: integer, nothing: integer });
export type ControlCounts = Infer<typeof controlCounts>;

export const controlSummary = /* @__PURE__ */ object({ id: string, title: string, area: string, areaId: areaId, status: proofStatus, proof: oneOf(['MACHINE', 'PERSON', 'DOCUMENT']), reportedByApplication: boolean, places: integer, failing: integer, notSeen: integer, behind: oneOf(['MACHINE', 'TASK', 'DOCUMENT', 'RECORDS']), owner: nullable(owner), ownOwner: nullable(owner), doneBy: nullable(owner), frameworks: array(string), lastProofAt: nullable(string), nextProofAt: nullable(string), unknown: nullable(unknownReason) });
export type ControlSummary = Infer<typeof controlSummary>;

export const controlPlace = /* @__PURE__ */ object({ assetId: string, assetName: string, systemId: nullable(string), systemName: nullable(string), status: proofStatus, note: nullable(string), findingId: nullable(string) });
export type ControlPlace = Infer<typeof controlPlace>;

export const week = /* @__PURE__ */ object({ from: string, status: proofStatus });
export type Week = Infer<typeof week>;

export const requirementReference = /* @__PURE__ */ object({ frameworkId: string, frameworkName: string, requirementId: string });
export type RequirementReference = Infer<typeof requirementReference>;

export const linkedStatement = /* @__PURE__ */ object({ policyId: string, policyTitle: string, statementId: string, text: string });
export type LinkedStatement = Infer<typeof linkedStatement>;

export const linkOrigin = /* @__PURE__ */ oneOf(['XGRC', 'NIST', 'PERSON', 'AI']);
export type LinkOrigin = Infer<typeof linkOrigin>;

export const linkDraft = /* @__PURE__ */ object({ frameworkId: string, frameworkName: string, requirementId: nullable(string), summary: nullable(string), controlId: string, title: string, needed: boolean, origin: linkOrigin, reason: string, person: string, at: string, revision: integer, linkRevision: integer, waiting: boolean });
export type LinkDraft = Infer<typeof linkDraft>;

export const nistCode = /* @__PURE__ */ object({ code: string, title: string });
export type NistCode = Infer<typeof nistCode>;

export const linkSuggestion = /* @__PURE__ */ object({ frameworkId: string, frameworkName: string, requirementId: string, summary: string, needed: nullable(boolean), waiting: boolean });
export type LinkSuggestion = Infer<typeof linkSuggestion>;

export const instruction = /* @__PURE__ */ object({ name: string, kind: oneOf(['CODE', 'STEPS']), language: nullable(oneOf(['SHELL', 'TERRAFORM'])), text: string });
export type Instruction = Infer<typeof instruction>;

export const stepItem = /* @__PURE__ */ object({ target: target, name: string, action: string, detail: nullable(string), fixes: array(instruction), care: nullable(string), owner: nullable(owner), ownOwner: nullable(owner), since: nullable(string), waiting: boolean });
export type StepItem = Infer<typeof stepItem>;

export const taskCheck = /* @__PURE__ */ object({ worked: boolean, checkedBy: person, checkedAt: string });
export type TaskCheck = Infer<typeof taskCheck>;

export const restore = /* @__PURE__ */ object({ systemId: string, systemName: string, recoveryMinutes: integer, lossMinutes: integer });
export type Restore = Infer<typeof restore>;

export const taskCompletion = /* @__PURE__ */ object({ doneBy: person, doneAt: string, result: privateText, proofs: array(proof), checkOn: nullable(string), checked: nullable(taskCheck), restores: array(restore) });
export type TaskCompletion = Infer<typeof taskCompletion>;

export const task = /* @__PURE__ */ object({ id: string, revision: integer, topic: string, session: nullable(string), title: string, owner: nullable(owner), ownOwner: nullable(owner), areaId: areaId, intervalMonths: nullable(integer), dueBy: string, completion: nullable(taskCompletion), closed: boolean, state: oneOf(['PLANNED', 'DONE', 'DUE_SOON', 'OVERDUE', 'TO_CHECK', 'CLOSED']), mayComplete: boolean, waiting: nullable(waiting), incident: nullable(namedLink) });
export type Task = Infer<typeof task>;

export const taskTemplate = /* @__PURE__ */ object({ topic: string, title: string, purpose: string, intervalMonths: integer, session: string, steps: array(string), accepted: array(string), rejected: array(string) });
export type TaskTemplate = Infer<typeof taskTemplate>;

export const policySummary = /* @__PURE__ */ object({ id: string, topics: array(string), audience: oneOf(['EVERYBODY', 'ENGINEERS', 'OWNERS']), title: string, summary: nullable(string), format: oneOf(['RULES', 'DOCUMENT', 'FILE']), owner: nullable(owner), ownOwner: nullable(owner), areaId: areaId, rules: integer, blanks: integer, draftRevision: nullable(integer), state: oneOf(['DRAFT', 'SCHEDULED', 'IN_EFFECT', 'REVIEW_OVERDUE', 'RETIRED']), openQuestions: integer, version: nullable(integer), reviewBy: nullable(string), draftState: nullable(oneOf(['EDITING', 'WAITING_FOR_APPROVAL', 'APPROVED'])), contradictions: integer, confirmations: integer, waiting: nullable(waiting) });
export type PolicySummary = Infer<typeof policySummary>;

export const stepSource = /* @__PURE__ */ object({ kind: string, kindName: string, sourceId: nullable(string), problem: oneOf(['NOT_CONNECTED', 'NOT_ADMITTED', 'SILENT', 'INCOMPLETE', 'NOT_TOLD']) });
export type StepSource = Infer<typeof stepSource>;

export const nextStep = /* @__PURE__ */ object({ kind: oneOf(['SCHEDULE_TASK', 'DO_TASK', 'POLICY', 'FIX_PLACES', 'FIX_RECORDS', 'CONNECT_SOURCE', 'DECIDED', 'WORKS', 'NOTHING_TO_CHECK']), fixes: array(instruction), care: nullable(string), items: array(stepItem), itemCount: integer, task: nullable(task), taskTemplate: nullable(taskTemplate), policy: nullable(policySummary), policyTemplateId: nullable(string), policyTopic: nullable(string), sources: array(stepSource) });
export type NextStep = Infer<typeof nextStep>;

export const controlDetail = /* @__PURE__ */ object({ summary: controlSummary, objective: string, places: array(controlPlace), weeks: array(week), checks: array(checkAnswer), decisions: array(decision), requirements: array(requirementReference), statements: array(linkedStatement), risks: array(linkedRisk), drafts: array(linkDraft), nist: array(nistCode), suggestions: array(linkSuggestion), waiting: nullable(waiting), revision: integer, nextStep: nextStep });
export type ControlDetail = Infer<typeof controlDetail>;

export const controlLinks = /* @__PURE__ */ object({ id: string, title: string, objective: string, reportedByApplication: boolean, nist: array(nistCode), requirements: array(requirementReference), suggestions: array(linkSuggestion), drafts: array(linkDraft) });
export type ControlLinks = Infer<typeof controlLinks>;

export const newComputer = /* @__PURE__ */ object({ model: string, serialNumber: string, issuedOn: nullable(string), returnedOn: nullable(string), wipedOn: nullable(string), holderId: nullable(string) });
export type NewComputer = Infer<typeof newComputer>;

export const createComputerCall = /* @__PURE__ */ object({ operation: oneOf(['createComputer']), body: newComputer });
export type CreateComputerCall = Infer<typeof createComputerCall>;

export const invitation = /* @__PURE__ */ object({ serverKeyId: string, id: string, sourceId: string, kind: string, createdBy: string, expiresAt: string });
export type Invitation = Infer<typeof invitation>;

export const createdInvitation = /* @__PURE__ */ object({ invitation: invitation, code: string });
export type CreatedInvitation = Infer<typeof createdInvitation>;

export const createdItems = /* @__PURE__ */ object({ items: array(namedLink) });
export type CreatedItems = Infer<typeof createdItems>;

export const currentUser = /* @__PURE__ */ object({ personId: nullable(string), subject: string, name: string, isOwner: boolean, organization: string, roles: array(role), auditorRoleIgnored: boolean, accessUntil: nullable(string), accessContacts: array(string), accessEnded: boolean, decider: boolean, waitingForMe: integer, areas: array(areaId), startNeeded: boolean });
export type CurrentUser = Infer<typeof currentUser>;

export const dataClass = /* @__PURE__ */ object({ id: string, name: string, importance: oneOf(['BASIC', 'IMPORTANT', 'CRITICAL']), kinds: integer, systems: integer, vendors: integer });
export type DataClass = Infer<typeof dataClass>;

export const dataSummary = /* @__PURE__ */ object({ id: string, revision: integer, name: string, description: nullable(string), dataClass: string, personal: boolean, owner: nullable(owner), ownOwner: nullable(owner), areaId: areaId, closed: boolean, systems: array(namedLink), vendors: array(namedLink), waiting: nullable(waiting), className: string });
export type DataSummary = Infer<typeof dataSummary>;

export const dataDetail = /* @__PURE__ */ object({ summary: dataSummary, history: array(change) });
export type DataDetail = Infer<typeof dataDetail>;

export const dataTag = /* @__PURE__ */ object({ id: string, name: string, dataClass: string, className: string });
export type DataTag = Infer<typeof dataTag>;

export const proposalDecisionInput = /* @__PURE__ */ object({ id: string, confirmed: boolean, comment: nullable(string), ownReason: nullable(string) });
export type ProposalDecisionInput = Infer<typeof proposalDecisionInput>;

export const proposalDecisions = /* @__PURE__ */ object({ decisions: array(proposalDecisionInput) });
export type ProposalDecisions = Infer<typeof proposalDecisions>;

export const decideProposalsCall = /* @__PURE__ */ object({ operation: oneOf(['decideProposals']), body: proposalDecisions });
export type DecideProposalsCall = Infer<typeof decideProposalsCall>;

export const proposalItem = /* @__PURE__ */ object({ kind: oneOf(['ACCOUNT', 'AREA', 'ASSET', 'CONTROL_DECISION', 'CONTROL_OWNER', 'DATA', 'LINK', 'METHOD', 'PERSON', 'POLICY_RETIREMENT', 'POLICY_REVIEW', 'RISK', 'SCOPE', 'SOURCE_ADMISSION', 'SOURCE_REMOVAL', 'SYSTEM', 'TASK', 'VENDOR', 'CONTENT_ERASURE', 'HOLD', 'INCIDENT', 'INCIDENT_RULES', 'RETENTION']), target: nullable(target), name: string, reasons: array(oneOf(['SOURCE_ADMITTED', 'SOURCE_REMOVED', 'LEFT_OUT_OF_AUDIT', 'IMPORTANCE_LOWERED', 'SYSTEM_CLOSED', 'OWN_ANSWERS', 'ASSET_RETIRED', 'ASSET_LESS_STRICT', 'CONTROL_DECIDED', 'VENDOR_ENDED', 'RISK_LOWERED', 'RISK_CLOSED', 'TASK_LESS_OFTEN', 'TASK_POSTPONED', 'TASK_STOPPED', 'LINK_CHANGED', 'METHOD_CHANGED', 'SCOPE_CHANGED', 'POLICY_EXTENDED', 'POLICY_RETIRED', 'ACCOUNT_RELEASED', 'ACCOUNT_NOT_PERSONAL', 'PERSON_RETURNED', 'PERSON_STAYS', 'PERSON_ERASED', 'DATA_CLASS_LOWERED', 'DATA_NOT_PERSONAL', 'DATA_CLOSED', 'FRAMEWORK_STOPPED', 'RISK_POSTPONED', 'RISK_TREATED', 'INCIDENT_DISMISSED', 'INCIDENT_LOWERED', 'INCIDENT_CLOSED', 'INCIDENT_NOT_PERSONAL', 'INCIDENT_NARROWED', 'INCIDENT_CLOCK_MOVED', 'NOTIFICATION_SKIPPED', 'INCIDENT_RULES_WEAKENED', 'CONTENT_ERASED', 'RETENTION_SHORTENED', 'HOLD_ENDED', 'TARGET_LOWERED', 'DECIDER_CHANGED'])), why: nullable(string), changes: array(fieldChange) });
export type ProposalItem = Infer<typeof proposalItem>;

export const decidedProposal = /* @__PURE__ */ object({ id: string, author: string, proposedAt: string, items: array(proposalItem), confirmed: boolean, decidedBy: string, decidedAt: string, comment: nullable(string), ownReason: nullable(string) });
export type DecidedProposal = Infer<typeof decidedProposal>;

export const decisionResult = /* @__PURE__ */ object({ id: string, done: boolean, code: nullable(string), details: nullable(string) });
export type DecisionResult = Infer<typeof decisionResult>;

export const downtimeLimits = /* @__PURE__ */ object({ criticalUpTo: integer, importantUpTo: integer });
export type DowntimeLimits = Infer<typeof downtimeLimits>;

export const dueDays = /* @__PURE__ */ object({ critical: integer, high: integer, medium: integer, low: integer });
export type DueDays = Infer<typeof dueDays>;

export const duty = /* @__PURE__ */ object({ text: string, controlId: nullable(string), taskId: nullable(string), notForUs: nullable(string) });
export type Duty = Infer<typeof duty>;

export const dutyCondition = /* @__PURE__ */ object({ personalData: boolean, systems: array(string), minSeverity: nullable(string) });
export type DutyCondition = Infer<typeof dutyCondition>;

export const dutyRule = /* @__PURE__ */ object({ id: string, name: string, whom: string, minutes: nullable(integer), startsAt: oneOf(['AWARE', 'NOTICED']), when: dutyCondition, inUse: boolean, incidents: integer, note: nullable(string) });
export type DutyRule = Infer<typeof dutyRule>;

export const error = /* @__PURE__ */ object({ code: string, details: string }, { line: integer });
export type Error = Infer<typeof error>;

export const estimate = /* @__PURE__ */ object({ low: number, likely: number, high: number, basis: string });
export type Estimate = Infer<typeof estimate>;

export const exclusion = /* @__PURE__ */ object({ requirementId: string, reason: string });
export type Exclusion = Infer<typeof exclusion>;

export const policyBlank = /* @__PURE__ */ object({ name: string, unit: nullable(oneOf(['HOURS', 'DAYS'])), value: nullable(string), usual: array(string), rules: array(blankUse) });
export type PolicyBlank = Infer<typeof policyBlank>;

export const filledBlanks = /* @__PURE__ */ object({ blanks: array(policyBlank), submitted: array(namedLink) });
export type FilledBlanks = Infer<typeof filledBlanks>;

export const severity = /* @__PURE__ */ oneOf(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);
export type Severity = Infer<typeof severity>;

export const finding = /* @__PURE__ */ object({ id: string, controlId: string, checkId: string, action: string, why: string, assetId: string, assetName: string, subject: string, location: assetLocation, systemId: nullable(string), systemName: nullable(string), owner: nullable(owner), importance: oneOf(['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL']), state: oneOf(['OPEN', 'CHECKING', 'PROPOSED', 'EXCEPTION', 'FIXED']), since: string, severity: severity, dueBy: string, ticketUrl: nullable(string), areaId: areaId });
export type Finding = Infer<typeof finding>;

export const moreTimeOption = /* @__PURE__ */ object({ length: oneOf(['DAYS_3', 'WEEK_1', 'WEEKS_2', 'MONTH_1', 'MONTHS_3']), until: string });
export type MoreTimeOption = Infer<typeof moreTimeOption>;

export const moreTime = /* @__PURE__ */ object({ from: string, until: string, options: array(moreTimeOption) });
export type MoreTime = Infer<typeof moreTime>;

export const repair = /* @__PURE__ */ object({ seenAt: string, sourceId: string, kind: string, kindName: string, gone: boolean });
export type Repair = Infer<typeof repair>;

export const findingDetail = /* @__PURE__ */ object({ finding: finding, title: string, fixes: array(instruction), recheck: array(instruction), care: nullable(string), fixesFor: nullable(string), failedItems: array(string), seenBy: array(seenBy), exception: nullable(decision), requirements: nullable(array(requirementReference)), waiting: nullable(waiting), mayAct: boolean, moreTime: nullable(moreTime), fixed: nullable(repair) });
export type FindingDetail = Infer<typeof findingDetail>;

export const findingPage = /* @__PURE__ */ object({ total: integer, findings: array(finding) });
export type FindingPage = Infer<typeof findingPage>;

export const framework = /* @__PURE__ */ object({ id: string, name: string, version: string, inUse: boolean, hasApplicabilityStatement: boolean, requirements: integer, counts: nullable(controlCounts), gaps: nullable(integer), periodFrom: nullable(string), periodTo: nullable(string), waiting: nullable(waiting) });
export type Framework = Infer<typeof framework>;

export const handbookEntry = /* @__PURE__ */ object({ id: string, title: string, version: integer, effectiveFrom: string, confirmed: boolean, mustConfirm: boolean });
export type HandbookEntry = Infer<typeof handbookEntry>;

export const howTo = /* @__PURE__ */ object({ title: string, location: string, version: nullable(string), checkedOn: string });
export type HowTo = Infer<typeof howTo>;

export const policyStatement = /* @__PURE__ */ object({ id: string, text: string, controls: array(string), howTo: nullable(howTo) });
export type PolicyStatement = Infer<typeof policyStatement>;

export const policySection = /* @__PURE__ */ object({ title: string, why: nullable(string), statements: array(policyStatement) });
export type PolicySection = Infer<typeof policySection>;

export const policyRulesBody = /* @__PURE__ */ object({ format: oneOf(['RULES']), sections: array(policySection) });
export type PolicyRulesBody = Infer<typeof policyRulesBody>;

export const policyDocumentBody = /* @__PURE__ */ object({ format: oneOf(['DOCUMENT']), markdown: string });
export type PolicyDocumentBody = Infer<typeof policyDocumentBody>;

export const policyFileBody = /* @__PURE__ */ object({ format: oneOf(['FILE']), name: string, mediaType: string, size: integer, documentHash: string });
export type PolicyFileBody = Infer<typeof policyFileBody>;

export const policyBody = /* @__PURE__ */ union('format', [policyRulesBody, policyDocumentBody, policyFileBody]);
export type PolicyBody = Infer<typeof policyBody>;

export const handbookText = /* @__PURE__ */ object({ title: string, purpose: nullable(string), scope: nullable(string), body: policyBody });
export type HandbookText = Infer<typeof handbookText>;

export const handbookPolicy = /* @__PURE__ */ object({ id: string, version: integer, owner: string, effectiveFrom: string, text: handbookText, confirmed: boolean, changedStatements: array(string) });
export type HandbookPolicy = Infer<typeof handbookPolicy>;

export const hold = /* @__PURE__ */ object({ id: string, revision: integer, name: privateText, incidentId: nullable(string), recordedBy: person, recordedAt: string, endedAt: nullable(string), waiting: nullable(waiting) });
export type Hold = Infer<typeof hold>;

export const workWait = /* @__PURE__ */ object({ reason: oneOf(['NEXT_READING', 'SECOND_PERSON', 'MORE_TIME']), names: array(string), until: nullable(string), missingRole: nullable(missingRole) });
export type WorkWait = Infer<typeof workWait>;

export const scheduleUsualTasksCall = /* @__PURE__ */ object({ operation: oneOf(['scheduleUsualTasks']) });
export type ScheduleUsualTasksCall = Infer<typeof scheduleUsualTasksCall>;

export const writeUsualPoliciesCall = /* @__PURE__ */ object({ operation: oneOf(['writeUsualPolicies']) });
export type WriteUsualPoliciesCall = Infer<typeof writeUsualPoliciesCall>;

export const ownerInput = /* @__PURE__ */ object({ personId: nullable(string), name: string });
export type OwnerInput = Infer<typeof ownerInput>;

export const reviewPlaceInput = /* @__PURE__ */ object({ provider: string, place: string, reviewer: ownerInput });
export type ReviewPlaceInput = Infer<typeof reviewPlaceInput>;

export const otherAccessPlace = /* @__PURE__ */ object({ name: string, systemId: nullable(string), reviewer: ownerInput });
export type OtherAccessPlace = Infer<typeof otherAccessPlace>;

export const newAccessReview = /* @__PURE__ */ object({ dueBy: string, places: array(reviewPlaceInput), others: array(otherAccessPlace) });
export type NewAccessReview = Infer<typeof newAccessReview>;

export const startAccessReviewCall = /* @__PURE__ */ object({ operation: oneOf(['startAccessReview']), body: newAccessReview });
export type StartAccessReviewCall = Infer<typeof startAccessReviewCall>;

export const workCall = /* @__PURE__ */ union('operation', [addAssetsCall, addUsualRisksCall, scheduleUsualTasksCall, writeUsualPoliciesCall, startAccessReviewCall, assignAccountsCall, createComputerCall, changeComputerCall, decideProposalsCall]);
export type WorkCall = Infer<typeof workCall>;

export const workAction = /* @__PURE__ */ object({ kind: oneOf(['OPEN', 'DO']), label: string, target: target, call: nullable(workCall) });
export type WorkAction = Infer<typeof workAction>;

export const reviewPlaceReference = /* @__PURE__ */ object({ provider: nullable(string), place: nullable(string), number: nullable(integer) });
export type ReviewPlaceReference = Infer<typeof reviewPlaceReference>;

export const workItem = /* @__PURE__ */ object({ id: string, kind: oneOf(['CLOCK', 'REPORT', 'INCIDENT', 'FINDING', 'PROPOSAL', 'RISK', 'RISKS', 'POLICY', 'POLICY_BLANKS', 'POLICY_APPROVAL', 'POLICY_CONFIRMATION', 'TASK', 'TASKS', 'VENDOR', 'ACCOUNTS', 'LEAVER', 'COMPUTER', 'ASSETS', 'SYSTEM', 'SOURCE', 'METHOD', 'EXCEPTION', 'STATEMENT', 'ACCESS_REVIEW', 'OWNERSHIP', 'AREA', 'ROLE', 'CONTROL', 'SERVER']), title: string, detail: string, why: nullable(string), count: integer, severity: nullable(severity), broken: boolean, dueBy: nullable(string), dueAt: nullable(string), owner: nullable(owner), waiting: nullable(workWait), action: workAction, place: nullable(reviewPlaceReference) });
export type WorkItem = Infer<typeof workItem>;

export const newArea = /* @__PURE__ */ object({ id: areaId, name: string });
export type NewArea = Infer<typeof newArea>;

export const work = /* @__PURE__ */ object({ todo: array(workItem), waiting: array(workItem), upcoming: array(workItem), others: array(workItem), otherCount: integer, newAreas: array(newArea), areas: array(area) });
export type Work = Infer<typeof work>;

export const home = /* @__PURE__ */ object({ controls: controlCounts, work: work, checkpoint: nullable(checkpoint), serverKeyId: string, audits: array(auditPeriod) });
export type Home = Infer<typeof home>;

export const importanceOverride = /* @__PURE__ */ object({ importance: oneOf(['BASIC', 'IMPORTANT', 'CRITICAL']), reason: string, calculated: oneOf(['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL']) });
export type ImportanceOverride = Infer<typeof importanceOverride>;

export const importanceView = /* @__PURE__ */ object({ importance: oneOf(['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL']), suggested: oneOf(['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL']), cause: oneOf(['OVERRIDE', 'DATA', 'DOWNTIME', 'CHANGES', 'STOPS', 'NOTHING', 'OPEN']), subject: nullable(string), override: nullable(importanceOverride), changedBy: nullable(string), changedAt: nullable(string), outdated: boolean });
export type ImportanceView = Infer<typeof importanceView>;

export const incidentAssessment = /* @__PURE__ */ object({ incident: boolean, reason: privateText, decidedBy: person, decidedAt: string });
export type IncidentAssessment = Infer<typeof incidentAssessment>;

export const incidentCounts = /* @__PURE__ */ object({ reported: integer, open: integer, recovered: integer, closed: integer, dismissed: integer });
export type IncidentCounts = Infer<typeof incidentCounts>;

export const incidentDelay = /* @__PURE__ */ object({ kind: oneOf(['ASSESSMENT', 'PERSONAL_DATA', 'NOTIFICATION', 'CLOSING', 'CORRECTION', 'CORRECTION_CHECK']), incidentId: nullable(string), name: nullable(string), dueAt: string, doneAt: nullable(string) });
export type IncidentDelay = Infer<typeof incidentDelay>;

export const incidentLevel = /* @__PURE__ */ object({ id: string, name: string });
export type IncidentLevel = Infer<typeof incidentLevel>;

export const incidentSummary = /* @__PURE__ */ object({ id: string, title: privateText, state: oneOf(['REPORTED', 'DISMISSED', 'OPEN', 'RECOVERED', 'CLOSED']), severity: nullable(incidentLevel), systems: array(namedLink), lead: nullable(owner), reportedBy: owner, reportedAt: string, noticedAt: string, closedAt: nullable(string), detectMinutes: nullable(integer), containMinutes: nullable(integer), recoverMinutes: nullable(integer), outageMinutes: nullable(integer), nextDeadline: nullable(string), overdue: boolean, dismissal: nullable(incidentAssessment), waiting: nullable(waiting), personalData: nullable(oneOf(['YES', 'NO', 'UNKNOWN'])) });
export type IncidentSummary = Infer<typeof incidentSummary>;

export const incidentTimes = /* @__PURE__ */ object({ began: nullable(string), noticed: string, contained: nullable(string), stopped: nullable(string), restored: nullable(string), dataLostSince: nullable(string) });
export type IncidentTimes = Infer<typeof incidentTimes>;

export const notificationDecision = /* @__PURE__ */ object({ done: boolean, at: nullable(string), reason: nullable(privateText), proofs: array(proof), decidedBy: person, decidedAt: string });
export type NotificationDecision = Infer<typeof notificationDecision>;

export const incidentDuty = /* @__PURE__ */ object({ id: string, name: string, whom: string, minutes: nullable(integer), startsAt: oneOf(['AWARE', 'NOTICED']), deadline: nullable(string), state: oneOf(['NOT_STARTED', 'RUNNING', 'OVERDUE', 'DONE', 'SKIPPED']), decision: nullable(notificationDecision), waiting: nullable(waiting), note: nullable(string) });
export type IncidentDuty = Infer<typeof incidentDuty>;

export const incidentStep = /* @__PURE__ */ object({ kind: oneOf(['ASSESS', 'PERSONAL_DATA', 'CONTAIN', 'NOTIFY', 'RESTORE', 'EXPLAIN', 'CORRECT', 'WAIT', 'CLOSE', 'DONE']), dutyId: nullable(string) });
export type IncidentStep = Infer<typeof incidentStep>;

export const incidentRequest = /* @__PURE__ */ object({ reasons: array(oneOf(['INCIDENT_DISMISSED', 'INCIDENT_LOWERED', 'INCIDENT_CLOSED', 'INCIDENT_NOT_PERSONAL', 'INCIDENT_NARROWED', 'INCIDENT_CLOCK_MOVED', 'NOTIFICATION_SKIPPED', 'INCIDENT_REOPENED'])), dutyId: nullable(string), state: oneOf(['WAITING', 'CONFIRMED', 'REFUSED', 'WITHDRAWN']) });
export type IncidentRequest = Infer<typeof incidentRequest>;

export const incidentEvent = /* @__PURE__ */ object({ at: string, by: string, kind: oneOf(['REPORTED', 'NOTE', 'CHANGE']), number: nullable(integer), text: nullable(privateText), proofs: array(proof), changes: array(fieldChange), request: nullable(incidentRequest) });
export type IncidentEvent = Infer<typeof incidentEvent>;

export const incidentDetail = /* @__PURE__ */ object({ summary: incidentSummary, limited: boolean, revision: integer, description: nullable(privateText), assessment: nullable(incidentAssessment), data: array(dataTag), suggestedData: array(dataTag), personalData: oneOf(['YES', 'NO', 'UNKNOWN']), times: incidentTimes, awareAt: nullable(string), cause: nullable(privateText), causeUnknown: boolean, lessons: nullable(privateText), corrections: array(task), noCorrections: nullable(privateText), duties: array(incidentDuty), closedBy: nullable(person), nextStep: incidentStep, missingToClose: array(oneOf(['CONTAINED', 'RESTORED', 'CAUSE', 'LESSONS', 'CORRECTIONS', 'PERSONAL_DATA', 'NOTIFICATIONS'])), timeline: array(incidentEvent), held: boolean, keptUntil: nullable(string), mayAssess: boolean, mayChange: boolean, mayClose: boolean, mayNote: boolean, delays: array(incidentDelay), erasedTexts: integer });
export type IncidentDetail = Infer<typeof incidentDetail>;

export const incidentLevelMeasure = /* @__PURE__ */ object({ severity: incidentLevel, count: integer });
export type IncidentLevelMeasure = Infer<typeof incidentLevelMeasure>;

export const incidentMeasure = /* @__PURE__ */ object({ kind: oneOf(['DETECT', 'CONTAIN', 'RECOVER', 'OUTAGE']), count: integer, medianMinutes: nullable(integer), longestMinutes: nullable(integer), levels: array(incidentLevelMeasure) });
export type IncidentMeasure = Infer<typeof incidentMeasure>;

export const incidentNumbers = /* @__PURE__ */ object({ closed: integer, measures: array(incidentMeasure) });
export type IncidentNumbers = Infer<typeof incidentNumbers>;

export const incidentPage = /* @__PURE__ */ object({ total: integer, incidents: array(incidentSummary), counts: incidentCounts, numbers: nullable(incidentNumbers), recordsSince: nullable(string) });
export type IncidentPage = Infer<typeof incidentPage>;

export const incidentReceipt = /* @__PURE__ */ object({ id: string });
export type IncidentReceipt = Infer<typeof incidentReceipt>;

export const severityRule = /* @__PURE__ */ object({ id: string, name: string, description: string, confirmClosing: boolean, incidents: integer });
export type SeverityRule = Infer<typeof severityRule>;

export const incidentRules = /* @__PURE__ */ object({ revision: integer, severities: array(severityRule), duties: array(dutyRule), waiting: nullable(waiting) });
export type IncidentRules = Infer<typeof incidentRules>;

export const incidentStatement = /* @__PURE__ */ object({ from: string, to: string, reports: integer, dismissed: integer, incidents: integer, digest: string, sourcesWatched: integer, gapDays: integer, confirmedBy: person, confirmedAt: string });
export type IncidentStatement = Infer<typeof incidentStatement>;

export const watchGap = /* @__PURE__ */ object({ sourceId: string, from: string, to: string });
export type WatchGap = Infer<typeof watchGap>;

export const incidentStatementPreview = /* @__PURE__ */ object({ from: string, to: string, reports: integer, dismissed: integer, incidents: integer, digest: string, sourcesWatched: integer, gapDays: integer, brokenControls: integer, gaps: array(watchGap), current: nullable(incidentStatement) });
export type IncidentStatementPreview = Infer<typeof incidentStatementPreview>;

export const linkWork = /* @__PURE__ */ object({ controls: integer, linked: integer, suggested: integer, open: integer, drafts: integer, items: array(controlLinks) });
export type LinkWork = Infer<typeof linkWork>;

export const method = /* @__PURE__ */ object({ revision: integer, importanceNames: array(string), likelihoods: array(string), impacts: array(string), levels: array(string), matrix: array(array(integer)), acceptable: integer, decider: nullable(owner), risksToRateAgain: integer, waiting: nullable(waiting), classes: array(dataClass), downtime: downtimeLimits, dueDays: dueDays });
export type Method = Infer<typeof method>;

export const recoveryTargets = /* @__PURE__ */ object({ mtdMinutes: integer, rtoMinutes: integer, rpoMinutes: nullable(integer) });
export type RecoveryTargets = Infer<typeof recoveryTargets>;

export const systemSummary = /* @__PURE__ */ object({ id: string, name: string, purpose: nullable(string), owner: nullable(owner), ownOwner: nullable(owner), importance: oneOf(['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL']), audited: boolean, assetCount: integer, controls: controlCounts, waiting: nullable(waiting), operator: nullable(owner), data: array(dataTag), failing: integer, risks: integer, risksAboveLimit: integer, targets: nullable(recoveryTargets), recoveryGaps: array(oneOf(['NOT_ANSWERED', 'OUTDATED', 'NOT_TESTED', 'TOO_SLOW', 'LOSS_TOO_LARGE', 'NEED_TOO_SLOW'])) });
export type SystemSummary = Infer<typeof systemSummary>;

export const vendorNeed = /* @__PURE__ */ object({ kind: oneOf(['APPROVAL', 'AGREEMENT', 'REPORT', 'DUTIES', 'FALLBACK', 'REVIEW']), status: proofStatus, detail: nullable(string) });
export type VendorNeed = Infer<typeof vendorNeed>;

export const vendorSummary = /* @__PURE__ */ object({ id: string, name: string, purpose: string, owner: nullable(owner), ownOwner: nullable(owner), importance: oneOf(['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL']), sourceKind: nullable(string), needs: array(vendorNeed), waiting: nullable(waiting) });
export type VendorSummary = Infer<typeof vendorSummary>;

export const ownershipProposal = /* @__PURE__ */ object({ kind: oneOf(['DATA', 'SYSTEM', 'OPERATOR', 'ASSET', 'CONTROL', 'VENDOR', 'RISK', 'TASK', 'POLICY', 'INCIDENT']), id: string, name: string });
export type OwnershipProposal = Infer<typeof ownershipProposal>;

export const responsibility = /* @__PURE__ */ object({ kind: oneOf(['AREA', 'DATA', 'SYSTEM', 'ASSET', 'CONTROL', 'RISK', 'VENDOR', 'POLICY', 'TASK']), id: string, name: string, owner: nullable(owner), ownOwner: nullable(owner), doneBy: nullable(owner), machine: boolean });
export type Responsibility = Infer<typeof responsibility>;

export const reviewWork = /* @__PURE__ */ object({ reviewId: string, provider: nullable(string), place: nullable(string), number: nullable(integer), name: string, left: integer, flagged: integer, dueBy: string });
export type ReviewWork = Infer<typeof reviewWork>;

export const myWork = /* @__PURE__ */ object({ findings: array(finding), work: work, tasks: array(task), systems: array(systemSummary), vendors: array(vendorSummary), proposals: array(ownershipProposal), policiesToConfirm: integer, findingCount: integer, responsibilities: array(responsibility), reviews: array(reviewWork) });
export type MyWork = Infer<typeof myWork>;

export const neededSystem = /* @__PURE__ */ object({ id: string, name: string, rtoMinutes: nullable(integer), fits: nullable(boolean) });
export type NeededSystem = Infer<typeof neededSystem>;

export const observation = /* @__PURE__ */ object({ id: string, source: object({ id: string, kind: string, collectorVersion: string }), fact: string, scope: string, query: object({ operations: array(string), parameters: record(string) }), startedAt: string, finishedAt: string, completeness: object({ complete: boolean, pages: integer }, { reason: string }), items: array(object({ id: string, attributes: record(scalar) })) });
export type Observation = Infer<typeof observation>;

export const observationResult = /* @__PURE__ */ object({ checkId: string, controlId: string, title: string, assetId: nullable(string), status: proofStatus, reason: nullable(string), failedCount: integer, failedItems: array(string) });
export type ObservationResult = Infer<typeof observationResult>;

export const personSummary = /* @__PURE__ */ object({ id: string, name: string, email: nullable(string), signedIn: boolean, active: boolean, leftOn: nullable(string), erased: boolean, looksAfter: integer, openFindings: integer, engineer: boolean, githubName: nullable(string), roles: array(role), accounts: array(account), attention: array(oneOf(['LEFT_BUT_OPEN', 'LOOKS_LEFT', 'NO_SECOND_FACTOR'])), sameAs: nullable(personSuggestion), uncertain: boolean });
export type PersonSummary = Infer<typeof personSummary>;

export const readComputer = /* @__PURE__ */ object({ id: string, computerId: nullable(string), model: string, serialNumber: string, person: nullable(owner), email: string, personWorksHere: boolean, assigned: nullable(boolean), named: boolean, recordable: boolean, readings: array(computerReading) });
export type ReadComputer = Infer<typeof readComputer>;

export const personDetail = /* @__PURE__ */ object({ summary: personSummary, owns: array(ownershipProposal), findings: array(finding), tasks: array(task), waiting: nullable(waiting), responsibilities: array(responsibility), computers: array(computer), readComputers: array(readComputer) });
export type PersonDetail = Infer<typeof personDetail>;

export const policyApproval = /* @__PURE__ */ object({ id: string, approver: string, mine: boolean, approvedAt: string, effectiveAt: string, secondsLeft: integer, policies: array(approvedPolicy) });
export type PolicyApproval = Infer<typeof policyApproval>;

export const refusedPolicy = /* @__PURE__ */ object({ policyId: string, code: string, details: string });
export type RefusedPolicy = Infer<typeof refusedPolicy>;

export const policyApprovalResult = /* @__PURE__ */ object({ approval: nullable(policyApproval), refused: array(refusedPolicy) });
export type PolicyApprovalResult = Infer<typeof policyApprovalResult>;

export const topicAnswer = /* @__PURE__ */ object({ questionId: string, place: string });
export type TopicAnswer = Infer<typeof topicAnswer>;

export const policyText = /* @__PURE__ */ object({ topics: array(string), answers: array(topicAnswer), audience: oneOf(['EVERYBODY', 'ENGINEERS', 'OWNERS']), title: string, purpose: nullable(string), scope: nullable(string), body: policyBody });
export type PolicyText = Infer<typeof policyText>;

export const policyVersion = /* @__PURE__ */ object({ policyId: string, version: integer, text: policyText, owner: owner, changeSummary: string, effectiveFrom: string, reviewBy: string, authors: array(person), approver: person, selfApprovalReason: nullable(string), approvedAt: string, mustRead: boolean, sequence: integer, hash: string });
export type PolicyVersion = Infer<typeof policyVersion>;

export const statementStatus = /* @__PURE__ */ object({ statementId: string, proof: nullable(oneOf(['MACHINE', 'PERSON', 'DOCUMENT'])), status: nullable(proofStatus), controlId: nullable(string), intervalMonths: nullable(integer), lastDoneAt: nullable(string), nextBy: nullable(string), changed: boolean });
export type StatementStatus = Infer<typeof statementStatus>;

export const policyDraft = /* @__PURE__ */ object({ revision: integer, text: policyText, owner: nullable(owner), changeSummary: string, effectiveFrom: string, reviewBy: string, authors: array(person), state: oneOf(['EDITING', 'WAITING_FOR_APPROVAL', 'APPROVED']), returnComment: nullable(string), emptyPlaces: array(string), openQuestions: array(string), changedStatements: array(string), suggestMustRead: boolean, mayApprove: boolean, updatedAt: string, ownOnly: boolean, blockedBy: array(string), missingRole: nullable(missingRole) });
export type PolicyDraft = Infer<typeof policyDraft>;

export const policyRetirementView = /* @__PURE__ */ object({ version: integer, reason: string, retiredBy: person, retiredAt: string });
export type PolicyRetirementView = Infer<typeof policyRetirementView>;

export const policyDetail = /* @__PURE__ */ object({ id: string, state: oneOf(['DRAFT', 'SCHEDULED', 'IN_EFFECT', 'REVIEW_OVERDUE', 'RETIRED']), current: nullable(policyVersion), statements: array(statementStatus), versions: array(policyVersion), draft: nullable(policyDraft), retirement: nullable(policyRetirementView), nextStatementNumber: integer, waiting: nullable(waiting) });
export type PolicyDetail = Infer<typeof policyDetail>;

export const policyFile = /* @__PURE__ */ object({ name: string, mediaType: string, size: integer, documentHash: string });
export type PolicyFile = Infer<typeof policyFile>;

export const policyTemplate = /* @__PURE__ */ object({ id: string, prefix: string, summary: string, first: boolean, text: policyText });
export type PolicyTemplate = Infer<typeof policyTemplate>;

export const policyTopic = /* @__PURE__ */ object({ topic: string, title: string, questions: array(object({ id: string, text: string })) });
export type PolicyTopic = Infer<typeof policyTopic>;

export const proposalView = /* @__PURE__ */ object({ id: string, author: string, proposedAt: string, items: array(proposalItem), important: boolean, confirmers: array(string), missingRole: nullable(missingRole), mine: boolean, mayConfirm: boolean, ownOnly: boolean, blockedBy: array(string), outdated: boolean });
export type ProposalView = Infer<typeof proposalView>;

export const proposals = /* @__PURE__ */ object({ waiting: array(proposalView), decided: array(decidedProposal) });
export type Proposals = Infer<typeof proposals>;

export const proposed = /* @__PURE__ */ object({ proposal: string });
export type Proposed = Infer<typeof proposed>;

export const protectionPosition = /* @__PURE__ */ object({ controlId: string, title: string, key: boolean, status: proofStatus, vouched: boolean });
export type ProtectionPosition = Infer<typeof protectionPosition>;

export const recordedObservation = /* @__PURE__ */ object({ sequence: integer, recordedAt: string, hash: string, previousHash: string, keyId: string, envelope: string, observation: observation, sourceName: string, factTitle: nullable(string), application: boolean, recheck: array(instruction), results: array(observationResult) });
export type RecordedObservation = Infer<typeof recordedObservation>;

export const recoveryResult = /* @__PURE__ */ object({ at: string, recoveryMinutes: integer, lossMinutes: nullable(integer), recoveryFits: nullable(boolean), lossFits: nullable(boolean), taskId: nullable(string), incidentId: nullable(string), current: boolean });
export type RecoveryResult = Infer<typeof recoveryResult>;

export const reportReading = /* @__PURE__ */ object({ coversOurService: boolean, cleanOpinion: boolean, failures: nullable(string), duties: array(duty) });
export type ReportReading = Infer<typeof reportReading>;

export const requirementSummary = /* @__PURE__ */ object({ id: string, summary: string, section: string, status: proofStatus, exclusion: nullable(string), controls: array(controlState), proof: nullable(oneOf(['MACHINE', 'PERSON', 'DOCUMENT'])), ownLinks: boolean });
export type RequirementSummary = Infer<typeof requirementSummary>;

export const requirementLinkView = /* @__PURE__ */ object({ controlId: string, title: string, control: nullable(controlSummary), needed: boolean, origin: linkOrigin, revision: integer, reason: nullable(string), person: nullable(string), confirmedBy: nullable(string), at: nullable(string) });
export type RequirementLinkView = Infer<typeof requirementLinkView>;

export const requirementDetail = /* @__PURE__ */ object({ frameworkId: string, frameworkName: string, requirement: requirementSummary, excludable: boolean, findings: array(finding), links: array(requirementLinkView), turnedOff: array(requirementLinkView), drafts: array(linkDraft), risks: array(linkedRisk), waiting: array(waiting) });
export type RequirementDetail = Infer<typeof requirementDetail>;

export const restoreTarget = /* @__PURE__ */ object({ systemId: string, systemName: string, importance: oneOf(['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL']), rtoMinutes: nullable(integer), rpoMinutes: nullable(integer), testedAt: nullable(string) });
export type RestoreTarget = Infer<typeof restoreTarget>;

export const retention = /* @__PURE__ */ object({ revision: integer, files: nullable(integer), incidents: nullable(integer), leavers: nullable(integer), waiting: nullable(waiting), clock: nullable(clockDoubt) });
export type Retention = Infer<typeof retention>;

export const reviewedAccount = /* @__PURE__ */ object({ account: account, person: nullable(namedLink), flags: array(oneOf(['LEFT', 'NO_PERSON', 'ADMINISTRATOR', 'IDLE', 'NEW'])), decision: nullable(accountDecision), own: boolean, mayDecide: boolean, deciders: array(string) });
export type ReviewedAccount = Infer<typeof reviewedAccount>;

export const reviewedAccountPage = /* @__PURE__ */ object({ total: integer, accounts: array(reviewedAccount) });
export type ReviewedAccountPage = Infer<typeof reviewedAccountPage>;

export const riskAcceptance = /* @__PURE__ */ object({ acceptedBy: person, reason: string, until: string, exceptionReason: nullable(string) });
export type RiskAcceptance = Infer<typeof riskAcceptance>;

export const riskPosition = /* @__PURE__ */ object({ original: string, expected: string, now: string, rank: integer, ranks: integer, aboveLimit: boolean, proven: boolean, protections: array(protectionPosition) });
export type RiskPosition = Infer<typeof riskPosition>;

export const riskLevel = /* @__PURE__ */ object({ likelihood: integer, impact: integer });
export type RiskLevel = Infer<typeof riskLevel>;

export const riskSummary = /* @__PURE__ */ object({ id: string, title: string, owner: nullable(owner), ownOwner: nullable(owner), systems: array(namedLink), position: riskPosition, state: oneOf(['NOT_RATED', 'TO_DECIDE', 'BEING_FIXED', 'FINE', 'ACCEPTED']), waiting: nullable(waiting), treatment: oneOf(['MITIGATE', 'ACCEPT', 'TRANSFER', 'AVOID']), level: riskLevel, dueBy: nullable(string), overdue: boolean, systemCount: integer, lacking: integer });
export type RiskSummary = Infer<typeof riskSummary>;

export const riskProtection = /* @__PURE__ */ object({ controlId: string, key: boolean });
export type RiskProtection = Infer<typeof riskProtection>;

export const riskMoney = /* @__PURE__ */ object({ currency: string, loss: estimate, frequency: estimate, protectedLoss: estimate, protectedFrequency: estimate, protectionCost: number });
export type RiskMoney = Infer<typeof riskMoney>;

export const riskTransfer = /* @__PURE__ */ object({ name: string, vendorId: nullable(string), reference: nullable(string) });
export type RiskTransfer = Infer<typeof riskTransfer>;

export const riskState = /* @__PURE__ */ object({ revision: integer, method: integer, title: string, description: string, owner: nullable(owner), rated: boolean, level: riskLevel, treatment: oneOf(['MITIGATE', 'ACCEPT', 'TRANSFER', 'AVOID']), residual: riskLevel, reason: nullable(string), systems: array(string), protections: array(riskProtection), statements: array(string), acceptance: nullable(riskAcceptance), money: nullable(riskMoney), closed: boolean, recordedBy: person, recordedAt: string, sequence: integer, dueBy: nullable(string), transfer: nullable(riskTransfer), doneOn: nullable(string), avoidance: nullable(string) });
export type RiskState = Infer<typeof riskState>;

export const yearlyLoss = /* @__PURE__ */ object({ low: number, likely: number, high: number, average: number });
export type YearlyLoss = Infer<typeof yearlyLoss>;

export const yearlyMoney = /* @__PURE__ */ object({ currency: string, unprotected: yearlyLoss, protected: yearlyLoss, protectedCounts: boolean, protectionCost: number });
export type YearlyMoney = Infer<typeof yearlyMoney>;

export const riskSystem = /* @__PURE__ */ object({ id: string, name: string, importance: oneOf(['NOT_RATED', 'BASIC', 'IMPORTANT', 'CRITICAL']), owner: nullable(owner), ownOwner: nullable(owner), lacks: array(controlState) });
export type RiskSystem = Infer<typeof riskSystem>;

export const riskDetail = /* @__PURE__ */ object({ summary: riskSummary, state: riskState, method: method, decider: nullable(owner), blind: nullable(string), yearly: nullable(yearlyMoney), history: array(change), systems: array(riskSystem) });
export type RiskDetail = Infer<typeof riskDetail>;

export const riskTemplate = /* @__PURE__ */ object({ id: string, title: string, description: string, first: boolean, systems: array(string), protections: array(riskProtection), question: string, blind: string });
export type RiskTemplate = Infer<typeof riskTemplate>;

export const rulesReceipt = /* @__PURE__ */ object({ digest: string, state: rulesState });
export type RulesReceipt = Infer<typeof rulesReceipt>;

export const scopeSection = /* @__PURE__ */ object({ id: string, title: string, optional: boolean, chosen: boolean, excludable: boolean, uncovered: integer });
export type ScopeSection = Infer<typeof scopeSection>;

export const scopeQuestion = /* @__PURE__ */ object({ id: string, text: string, exclusions: array(exclusion) });
export type ScopeQuestion = Infer<typeof scopeQuestion>;

export const scope = /* @__PURE__ */ object({ frameworkId: string, frameworkName: string, revision: integer, sections: array(scopeSection), exclusions: array(exclusion), questions: array(scopeQuestion), periodFrom: nullable(string), periodTo: nullable(string), waiting: nullable(waiting), inUse: boolean });
export type Scope = Infer<typeof scope>;

export const sourceGap = /* @__PURE__ */ object({ title: nullable(string), scope: nullable(string), problem: string, expected: nullable(string) });
export type SourceGap = Infer<typeof sourceGap>;

export const sourceScope = /* @__PURE__ */ object({ name: string, product: string, place: string, complete: boolean, problem: nullable(string) });
export type SourceScope = Infer<typeof sourceScope>;

export const source = /* @__PURE__ */ object({ id: string, kind: string, kindName: string, application: boolean, rules: nullable(rulesState), rulesProblem: nullable(string), keyId: string, registeredBy: string, registeredAt: string, lastObservedAt: nullable(string), silent: boolean, revokedAt: nullable(string), sees: array(string), assetCount: integer, blindControls: array(controlState), gaps: array(sourceGap), state: oneOf(['WAITING', 'PROPOSED', 'COUNTS', 'REVOKED', 'REMOVED']), scopes: array(sourceScope), waiting: nullable(waiting) });
export type Source = Infer<typeof source>;

export const startArea = /* @__PURE__ */ object({ id: areaId, name: string, summary: string, revision: integer, owner: nullable(owner), controls: array(namedLink), suggestions: array(areaSuggestion) });
export type StartArea = Infer<typeof startArea>;

export const start = /* @__PURE__ */ object({ needed: boolean, areas: array(startArea), tasks: integer, policies: integer, blanks: integer });
export type Start = Infer<typeof start>;

export const started = /* @__PURE__ */ object({ areas: array(area), tasks: integer, policies: integer });
export type Started = Infer<typeof started>;

export const suggestionResult = /* @__PURE__ */ object({ frameworkId: string, requirementId: nullable(string), controlId: string, problem: nullable(string) });
export type SuggestionResult = Infer<typeof suggestionResult>;

export const systemImpact = /* @__PURE__ */ object({ noticedBy: oneOf(['CUSTOMERS', 'COLLEAGUES', 'NOBODY']), reason: nullable(oneOf(['MONEY', 'CONTRACT', 'LAW', 'SAFETY', 'WORK'])), mtdMinutes: integer, rtoMinutes: integer, rpoMinutes: nullable(integer), rebuildable: boolean, answeredBy: person, answeredAt: string, current: boolean });
export type SystemImpact = Infer<typeof systemImpact>;

export const systemState = /* @__PURE__ */ object({ revision: integer, name: string, purpose: nullable(string), owner: nullable(owner), data: array(string), override: nullable(importanceOverride), vendors: array(string), audited: boolean, notAuditedReason: nullable(string), rules: array(assetRule), closed: boolean, recordedBy: person, recordedAt: string, sequence: integer, operator: nullable(owner), impact: nullable(systemImpact), needs: array(string) });
export type SystemState = Infer<typeof systemState>;

export const systemRestorePoint = /* @__PURE__ */ object({ state: oneOf(['KNOWN', 'NONE', 'UNKNOWN']), at: nullable(string), stopped: boolean, assetId: nullable(string), assetName: nullable(string), fits: nullable(boolean), unknown: integer });
export type SystemRestorePoint = Infer<typeof systemRestorePoint>;

export const systemRecovery = /* @__PURE__ */ object({ lastTest: nullable(recoveryResult), lastOutage: nullable(recoveryResult), restorePoint: nullable(systemRestorePoint), needs: array(neededSystem) });
export type SystemRecovery = Infer<typeof systemRecovery>;

export const systemDetail = /* @__PURE__ */ object({ id: string, state: systemState, importance: importanceView, findings: array(finding), vendors: array(vendorSummary), risks: array(linkedRisk), history: array(change), waiting: nullable(waiting), summary: systemSummary, findingCount: integer, recovery: systemRecovery });
export type SystemDetail = Infer<typeof systemDetail>;

export const systems = /* @__PURE__ */ object({ systems: array(systemSummary), assets: integer, unsorted: integer });
export type Systems = Infer<typeof systems>;

export const taskDetail = /* @__PURE__ */ object({ task: task, template: nullable(taskTemplate), completions: array(taskCompletion), restoreTargets: array(restoreTarget) });
export type TaskDetail = Infer<typeof taskDetail>;

export const ticketOrder = /* @__PURE__ */ object({ id: string, open: boolean, title: string, body: string, assignee: nullable(string), url: nullable(string) });
export type TicketOrder = Infer<typeof ticketOrder>;

export const uploadedPolicyFile = /* @__PURE__ */ object({ file: policyFile, suggestedTopics: array(string), answers: array(topicAnswer) });
export type UploadedPolicyFile = Infer<typeof uploadedPolicyFile>;

export const vendorAgreement = /* @__PURE__ */ object({ signedOn: string, coversDataProtection: boolean, location: nullable(string), file: nullable(evidenceFile) });
export type VendorAgreement = Infer<typeof vendorAgreement>;

export const vendorDocument = /* @__PURE__ */ object({ location: nullable(string), documentHash: nullable(string), file: nullable(evidenceFile) });
export type VendorDocument = Infer<typeof vendorDocument>;

export const vendorAssurance = /* @__PURE__ */ object({ kind: oneOf(['SOC2_TYPE1', 'SOC2_TYPE2', 'ISO27001', 'PENETRATION_TEST', 'QUESTIONNAIRE', 'OTHER']), issuer: string, coversUntil: string, proof: vendorDocument, reading: nullable(reportReading), acceptedReason: nullable(string) });
export type VendorAssurance = Infer<typeof vendorAssurance>;

export const vendorReview = /* @__PURE__ */ object({ reviewedBy: person, reviewedAt: string, conclusion: string, nextBy: string });
export type VendorReview = Infer<typeof vendorReview>;

export const vendorExit = /* @__PURE__ */ object({ endedOn: string, accessRemoved: boolean, dataDeleted: boolean, notes: string });
export type VendorExit = Infer<typeof vendorExit>;

export const vendorState = /* @__PURE__ */ object({ revision: integer, name: string, purpose: string, owner: nullable(owner), data: array(string), canChange: boolean, stops: array(string), override: nullable(importanceOverride), usedSince: nullable(string), agreement: nullable(vendorAgreement), assurances: array(vendorAssurance), fallback: nullable(string), subservice: boolean, approvedBy: nullable(person), approvedAt: nullable(string), review: nullable(vendorReview), exit: nullable(vendorExit), recordedBy: person, recordedAt: string, sequence: integer });
export type VendorState = Infer<typeof vendorState>;

export const vendorDetail = /* @__PURE__ */ object({ summary: vendorSummary, state: vendorState, importance: importanceView, runs: array(namedLink), sources: array(source), history: array(change) });
export type VendorDetail = Infer<typeof vendorDetail>;

export const vendorSuggestion = /* @__PURE__ */ object({ id: string, name: string, sourceId: string, reason: string, canChange: boolean, since: nullable(string) });
export type VendorSuggestion = Infer<typeof vendorSuggestion>;

export type AccountAssignment = { readonly personId: string | null; readonly purpose: string | null; readonly responsibleId: string | null; readonly reason?: string | null };

export type AccountDecisionInput = { readonly accountId: string; readonly keep: boolean; readonly reason: string | null };

export type AccountDecisions = { readonly provider: string; readonly place: string; readonly decisions: readonly AccountDecisionInput[]; readonly keepRest: number | null };

export type AiEntranceChange = { readonly revision: number; readonly open: boolean; readonly clientIds: readonly string[] };

export type ApplicabilityApprovalInput = { readonly revision: number; readonly digest: string };

export type AreaChange = { readonly revision: number; readonly personId: string };

export type AssetRecordInput = { readonly revision: number; readonly separate: boolean; readonly retired: boolean; readonly note: string | null; readonly owner: OwnerInput | null };

export type AuditorAccessInput = { readonly until: string | null };

export type BlankValue = { readonly name: string; readonly value: string };

export type BlankValues = { readonly values: readonly BlankValue[] };

export type ClockConfirmation = { readonly clock: string };

export type ControlOwnerInput = { readonly revision: number; readonly owner: OwnerInput | null };

export type CorrectionsInput = { readonly revision: number; readonly tasks: readonly NewCorrection[] };

export type DataChange = { readonly revision: number; readonly name: string; readonly description: string | null; readonly dataClass: string; readonly personal: boolean; readonly owner: OwnerInput | null; readonly closed: boolean; readonly reason: string | null; readonly replacedBy: string | null };

export type DataClassInput = { readonly id: string | null; readonly name: string; readonly importance: 'BASIC' | 'IMPORTANT' | 'CRITICAL' };

export type DecisionChange = { readonly revision: number; readonly reason: string; readonly until: string | null; readonly closed: boolean };

export type DraftReference = { readonly revision: number };

export type DraftReturn = { readonly revision: number; readonly comment: string };

export type DutyRuleInput = { readonly id: string | null; readonly name: string; readonly whom: string; readonly minutes: number | null; readonly startsAt: 'AWARE' | 'NOTICED'; readonly when: DutyCondition; readonly inUse: boolean; readonly note: string | null };

export type ExceptionInput = { readonly reason: string; readonly until: string };

export type Handover = { readonly to: string };

export type HoldEnd = { readonly revision: number; readonly reason: string };

export type ImportanceOverrideInput = { readonly importance: 'BASIC' | 'IMPORTANT' | 'CRITICAL'; readonly reason: string };

export type IncidentAssessmentInput = { readonly revision: number; readonly incident: boolean; readonly reason: string; readonly severity: string | null; readonly lead: OwnerInput | null; readonly systems: readonly string[]; readonly data: readonly string[]; readonly personalData: 'YES' | 'NO' | 'UNKNOWN' };

export type IncidentChange = { readonly revision: number; readonly title: string | null; readonly description: string | null; readonly severity: string | null; readonly lead: OwnerInput | null; readonly systems: readonly string[]; readonly data: readonly string[]; readonly personalData: 'YES' | 'NO' | 'UNKNOWN'; readonly times: IncidentTimes; readonly awareAt: string | null; readonly cause: string | null; readonly causeUnknown: boolean; readonly lessons: string | null; readonly noCorrections: string | null; readonly reason: string | null; readonly erasedTexts: number };

export type IncidentClosing = { readonly revision: number; readonly reason: string | null };

export type IncidentNoteInput = { readonly text: string | null; readonly proofs: readonly ProofInput[] };

export type IncidentReopening = { readonly revision: number; readonly reason: string };

export type IncidentRulesChange = { readonly revision: number; readonly severities: readonly SeverityRuleInput[]; readonly duties: readonly DutyRuleInput[]; readonly reason: string | null };

export type IncidentStatementInput = { readonly from: string; readonly to: string; readonly digest: string };

export type LinkDraftInput = { readonly revision: number; readonly needed: boolean; readonly reason: string; readonly closed: boolean };

export type LinkInput = { readonly ready: boolean; readonly revision: number; readonly linked: boolean; readonly needed: boolean; readonly reason: string };

export type LinkSuggestions = { readonly suggestions: readonly ({ readonly frameworkId: string; readonly requirementId: string | null; readonly controlId: string; readonly needed: boolean; readonly reason: string })[] };

export type MethodChange = { readonly reason?: string | null; readonly revision: number; readonly importanceNames: readonly string[]; readonly likelihoods: readonly string[]; readonly impacts: readonly string[]; readonly levels: readonly string[]; readonly matrix: readonly (readonly number[])[]; readonly acceptable: number; readonly decider: OwnerInput | null; readonly classes: readonly DataClassInput[]; readonly replacedClasses: readonly Replacement[]; readonly downtime: DowntimeLimits; readonly dueDays: DueDays };

export type NewCorrection = { readonly title: string; readonly owner: OwnerInput; readonly dueBy: string };

export type NewData = { readonly name: string; readonly description: string | null; readonly dataClass: string; readonly personal: boolean; readonly owner: OwnerInput | null };

export type NewDecision = { readonly controlId: string; readonly target: 'COMPANY' | 'SYSTEM' | 'ASSET'; readonly targetId: string; readonly kind: 'NOT_APPLICABLE' | 'EXCEPTION' | 'VOUCHED'; readonly reason: string; readonly until: string | null };

export type NewHold = { readonly name: string; readonly incidentId: string | null };

export type NewIncident = { readonly title: string; readonly description: string | null; readonly noticedAt: string; readonly systems: readonly string[]; readonly proofs: readonly ProofInput[] };

export type NewInvitation = { readonly sourceId: string; readonly kind: string };

export type NewPerson = { readonly name: string; readonly email: string };

export type NewPolicy = { readonly text: PolicyText; readonly owner: OwnerInput | null };

export type NewRisk = { readonly template: string | null; readonly title: string; readonly description: string; readonly owner: OwnerInput | null; readonly level: RiskLevel; readonly treatment: 'MITIGATE' | 'ACCEPT' | 'TRANSFER' | 'AVOID'; readonly residual: RiskLevel; readonly reason: string | null; readonly systems: readonly string[]; readonly protections: readonly RiskProtection[]; readonly statements: readonly string[]; readonly acceptance: RiskAcceptanceInput | null; readonly money: RiskMoney | null; readonly dueBy: string | null; readonly transfer: RiskTransferInput | null; readonly doneOn: string | null; readonly avoidance: string | null };

export type NewSystem = { readonly reason?: string | null; readonly name: string; readonly purpose: string | null; readonly owner: OwnerInput | null; readonly data: readonly string[]; readonly override: ImportanceOverrideInput | null; readonly vendors: readonly string[]; readonly audited: boolean; readonly notAuditedReason: string | null; readonly assetIds: readonly string[]; readonly keepAdding: boolean; readonly operator: OwnerInput | null; readonly impact: OutageAnswer | null; readonly needs: readonly string[] };

export type NewTask = { readonly topic: string; readonly title: string; readonly owner: OwnerInput | null; readonly intervalMonths: number; readonly dueBy: string };

export type NewVendor = { readonly name: string; readonly purpose: string; readonly owner: OwnerInput | null; readonly data: readonly string[]; readonly canChange: boolean; readonly stops: readonly string[]; readonly override: ImportanceOverrideInput | null; readonly usedSince: string | null; readonly agreement: VendorAgreementInput | null; readonly assurances: readonly VendorAssuranceInput[]; readonly fallback: string | null; readonly subservice: boolean; readonly approve: boolean };

export type NotificationInput = { readonly revision: number; readonly done: boolean; readonly at: string | null; readonly reason: string | null; readonly proofs: readonly ProofInput[] };

export type OtherAccessInput = { readonly result: string; readonly proofs: readonly ProofInput[] };

export type OutageAnswer = { readonly noticedBy: 'CUSTOMERS' | 'COLLEAGUES' | 'NOBODY'; readonly reason: 'MONEY' | 'CONTRACT' | 'LAW' | 'SAFETY' | 'WORK' | null; readonly mtdMinutes: number; readonly rtoMinutes: number; readonly rpoMinutes: number | null; readonly rebuildable: boolean };

export type OwnershipAnswer = { readonly accept: boolean };

export type PersonChange = { readonly leftOn: string | null; readonly reason?: string | null; readonly engineer: boolean; readonly githubName: string | null };

export type PersonDifference = { readonly other: string };

export type PersonJoining = { readonly into: string; readonly reason?: string | null };

export type PolicyApprovalInput = { readonly policies: readonly PolicyToApprove[] };

export type PolicyConfirmation = { readonly version: number };

export type PolicyDraftInput = { readonly revision: number; readonly text: PolicyText; readonly owner: OwnerInput | null; readonly changeSummary: string; readonly effectiveFrom: string; readonly reviewBy: string };

export type PolicyRetirementInput = { readonly version: number; readonly reason: string };

export type PolicyReviewInput = { readonly version: number; readonly reviewBy: string };

export type PolicyToApprove = { readonly policyId: string; readonly revision: number; readonly selfApprovalReason: string | null; readonly mustRead: boolean | null };

export type ProofInput = { readonly location: string | null; readonly fileHash: string | null };

export type RemovedDrafts = { readonly drafts: readonly ({ readonly frameworkId: string; readonly requirementId: string | null; readonly controlId: string; readonly revision: number })[] };

export type Replacement = { readonly id: string; readonly by: string };

export type RestoreInput = { readonly systemId: string; readonly recoveryMinutes: number; readonly lossMinutes: number };

export type RetentionChange = { readonly revision: number; readonly files: number | null; readonly incidents: number | null; readonly leavers: number | null; readonly reason: string | null };

export type RiskAcceptanceInput = { readonly reason: string; readonly until: string; readonly exceptionReason: string | null };

export type RiskChange = { readonly changeReason?: string | null; readonly revision: number; readonly title: string; readonly description: string; readonly owner: OwnerInput | null; readonly rated: boolean; readonly level: RiskLevel; readonly treatment: 'MITIGATE' | 'ACCEPT' | 'TRANSFER' | 'AVOID'; readonly residual: RiskLevel; readonly reason: string | null; readonly systems: readonly string[]; readonly protections: readonly RiskProtection[]; readonly statements: readonly string[]; readonly acceptance: RiskAcceptanceInput | null; readonly money: RiskMoney | null; readonly closed: boolean; readonly dueBy: string | null; readonly transfer: RiskTransferInput | null; readonly doneOn: string | null; readonly avoidance: string | null };

export type RiskTransferInput = { readonly to: string | null; readonly vendorId: string | null; readonly reference: string | null };

export type RulesAnswer = { readonly revision: number; readonly agreed: boolean };

export type ScopeChange = { readonly reason?: string | null; readonly revision: number; readonly sections: readonly string[]; readonly exclusions: readonly Exclusion[]; readonly periodFrom: string | null; readonly periodTo: string | null; readonly inUse: boolean };

export type SentLinks = { readonly links: readonly ({ readonly frameworkId: string; readonly requirementId: string; readonly controlId: string; readonly revision: number; readonly needed: boolean; readonly reason: string })[] };

export type SeverityRuleInput = { readonly id: string | null; readonly name: string; readonly description: string; readonly confirmClosing: boolean };

export type SourceRegistration = { readonly id: string; readonly kind: string; readonly publicKey: string };

export type SourceRemovalInput = { readonly reason: string };

export type StartInput = { readonly areas: readonly StartOwner[] };

export type StartOwner = { readonly areaId: AreaId; readonly revision: number; readonly personId: string };

export type SuggestedLinksInput = { readonly links: readonly ({ readonly frameworkId: string; readonly requirementId: string; readonly needed: boolean })[]; readonly reason: string };

export type SystemChange = { readonly reason?: string | null; readonly revision: number; readonly name: string; readonly purpose: string | null; readonly owner: OwnerInput | null; readonly data: readonly string[]; readonly override: ImportanceOverrideInput | null; readonly vendors: readonly string[]; readonly audited: boolean; readonly notAuditedReason: string | null; readonly rules: readonly AssetRule[]; readonly closed: boolean; readonly operator: OwnerInput | null; readonly impact: OutageAnswer | null; readonly needs: readonly string[]; readonly confirmImpact: boolean };

export type TaskChange = { readonly reason?: string | null; readonly revision: number; readonly title: string; readonly owner: OwnerInput | null; readonly intervalMonths: number | null; readonly dueBy: string; readonly closed: boolean };

export type TaskCheckInput = { readonly revision: number; readonly worked: boolean };

export type TaskCompletionInput = { readonly revision: number; readonly result: string; readonly proofs: readonly ProofInput[]; readonly nextBy: string | null; readonly checkOn: string | null; readonly restores: readonly RestoreInput[] };

export type TicketReport = { readonly url: string; readonly closed: boolean };

export type VendorAgreementInput = { readonly signedOn: string; readonly coversDataProtection: boolean; readonly location: string | null; readonly fileHash: string | null };

export type VendorAssuranceInput = { readonly kind: 'SOC2_TYPE1' | 'SOC2_TYPE2' | 'ISO27001' | 'PENETRATION_TEST' | 'QUESTIONNAIRE' | 'OTHER'; readonly issuer: string; readonly coversUntil: string; readonly proof: VendorDocumentInput; readonly reading: ReportReading | null; readonly acceptedReason: string | null };

export type VendorChange = { readonly reason?: string | null; readonly revision: number; readonly name: string; readonly purpose: string; readonly owner: OwnerInput | null; readonly data: readonly string[]; readonly canChange: boolean; readonly stops: readonly string[]; readonly override: ImportanceOverrideInput | null; readonly usedSince: string | null; readonly agreement: VendorAgreementInput | null; readonly assurances: readonly VendorAssuranceInput[]; readonly fallback: string | null; readonly subservice: boolean; readonly approve: boolean; readonly newReview: VendorReviewInput | null; readonly exit: VendorExit | null };

export type VendorDocumentInput = { readonly location: string | null; readonly documentHash: string | null; readonly fileHash: string | null };

export type VendorReviewInput = { readonly conclusion: string; readonly nextBy: string };

export type WrittenReason = { readonly reason: string };
