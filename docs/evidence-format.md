# Evidence format

Use this page to write a collector or an independent verifier. It defines what a collector sends, how the server stores it, and what an auditor receives. The facts and their attributes are in the [catalog](catalog.md).

## Observation

An observation is one answer from one source. The collector builds this JSON document:

| Field | Meaning |
| --- | --- |
| `id` | UUID, new for every observation |
| `source` | `id` of the registered source, its `kind`, and `collectorVersion` |
| `fact` | Fact ID from the catalog, such as `aws.iam.users` |
| `scope` | The part of the source that was read, such as `123456789012/eu-west-1` |
| `query` | `operations` called and their `parameters`. How a person can look at the same thing is in `recheck` of the [catalog](catalog.md#say-how-to-see-it-yourself). A source can't send such a text |
| `startedAt`, `finishedAt` | ISO 8601 times in UTC |
| `completeness` | `complete`, the number of `pages` read, and a `reason` when the answer is incomplete |
| `items` | Objects found. Each has an `id` and `attributes` |

The catalog lists the attributes of each fact. An item must have exactly these attributes, with the listed types. Collectors and the server both reject anything else, so a new field can't leave the source unnoticed. The attributes of a published fact never change. A different set of attributes gets a new fact ID, so older observations still match their definition.

An incomplete observation never proves a check. A failed item in it still counts as a failure.

A source that counts and isn't revoked has a gap in these cases. The report of `xgrc verify` and the page of the package name each one:

- The newest answer for a fact and a scope is incomplete, also when no check uses the fact.
- The newest answer for a fact and a scope no longer fits the packaged rules. It then counts like an incomplete observation without items, with the reason `RULES_CHANGED`, until this scope has a newer answer. Otherwise new rules would hide a failure in a part that nobody has read since.
- The newest answer is older than 2 days, and the source has a newer answer about something else. This counts for accounts, and for every fact without a check. The status of a check grows old by itself.
- A fact of this kind of source has no answer at all. This counts from 2 days after an administrator asked for the approval of the source, after the last approved rules of the application, or after `evidenceFrom`, whichever is later. It never counts for a fact with `optional: true`, because not every product knows it.
- The packaged rules have no fact at all for this kind of source. This is an application whose rules nobody has approved, or whose approved rules can't be loaded any more. Nobody reads its lists then, so it also counts as a source without a list of accounts.

An attribute is a string, an integer, or a boolean. These limits apply to one observation:

| Part | Limit |
| --- | --- |
| Document | 3,080,192 bytes. The envelope can have 4 MiB |
| `items` | 10,000, and each `id` only once |
| Item `id` | 512 characters |
| Attributes of an item | 32, with 1,024 characters each |
| `scope` | 256 characters |
| `operations`, `parameters` | 32 each |
| `reason` and each parameter | 2,048 characters |

## Signed envelope

Observations and server records use the same [DSSE](https://github.com/secure-systems-lab/dsse) envelope. It has one Ed25519 signature:

```json
{
  "payloadType": "application/vnd.xgrc.observation.v1+json",
  "payload": "<base64 of the document>",
  "signatures": [{ "keyid": "<key ID>", "sig": "<base64 signature>" }]
}
```

The signature covers `DSSEv1 <type length> <type> <payload length> <payload>`, with lengths in bytes. The key ID is the SHA-256 of the public key in SubjectPublicKeyInfo form, as lowercase hex.

The envelope text is stored and passed on unchanged. A reader checks the signature before it parses the payload. The package manifest is an exception: its payload contains the server key.

| Payload type | Signed by |
| --- | --- |
| `application/vnd.xgrc.observation.v1+json`, `application/vnd.xgrc.application-rules.v1+json` | The source's collector |
| `application/vnd.xgrc.source-registration.v1+json` | The server |
| `application/vnd.xgrc.source-revocation.v1+json` | The server |
| `application/vnd.xgrc.policy-publication.v1+json`, `application/vnd.xgrc.policy-retirement.v1+json` | The server |
| `application/vnd.xgrc.risk.v1+json`, `application/vnd.xgrc.vendor.v1+json` | The server |
| `application/vnd.xgrc.system.v1+json`, `application/vnd.xgrc.task.v1+json` | The server |
| `application/vnd.xgrc.scope.v1+json`, `application/vnd.xgrc.policy-acknowledgement.v1+json` | The server |
| `application/vnd.xgrc.method.v1+json`, `application/vnd.xgrc.asset.v1+json` | The server |
| `application/vnd.xgrc.control-decision.v1+json`, `application/vnd.xgrc.link.v1+json`, `application/vnd.xgrc.link-draft.v1+json` | The server |
| `application/vnd.xgrc.applicability-approval.v1+json`, `application/vnd.xgrc.policy-review.v1+json` | The server |
| `application/vnd.xgrc.computer.v1+json` | The server |
| `application/vnd.xgrc.proposal.v1+json`, `application/vnd.xgrc.proposal-decision.v1+json` | The server |
| `application/vnd.xgrc.roles.v1+json`, `application/vnd.xgrc.auditor-admission.v1+json` | The server |
| `application/vnd.xgrc.person.v1+json`, `application/vnd.xgrc.account.v1+json` | The server |
| `application/vnd.xgrc.data.v1+json`, `application/vnd.xgrc.control-owner.v1+json`, `application/vnd.xgrc.area.v1+json` | The server |
| `application/vnd.xgrc.incident.v1+json`, `application/vnd.xgrc.incident-note.v1+json` | The server |
| `application/vnd.xgrc.incident-rules.v1+json`, `application/vnd.xgrc.incident-statement.v1+json` | The server |
| `application/vnd.xgrc.retention-rules.v1+json`, `application/vnd.xgrc.content-hold.v1+json` | The server |
| `application/vnd.xgrc.content-erasure.v1+json`, `application/vnd.xgrc.access-review.v1+json` | The server |
| `application/vnd.xgrc.access-decisions.v1+json`, `application/vnd.xgrc.other-access-result.v1+json` | The server |
| `application/vnd.xgrc.access-review-closing.v1+json`, `application/vnd.xgrc.access-removal.v1+json` | The server |
| `application/vnd.xgrc.rules-decision.v1+json`, `application/vnd.xgrc.facts.v1+json` | The server |
| `application/vnd.xgrc.checkpoint.v1+json` | The server |
| `application/vnd.xgrc.package-manifest.v1+json` | The server |

### Send it to the server

A collector registers its public key once and then sends envelopes. [`openapi.yaml`](../openapi.yaml) has the exact requests and answers.

| Request | Content |
| --- | --- |
| `POST /v1/enrollment` | The invitation code, the public key, and the signature of `xgrc-enrollment-v1`, a line feed, and the code. The answer has the source ID and the key ID of the server |
| `POST /v1/observations` | The envelope with the observation. Sending the same text again returns the entry that exists |
| `POST /v1/application-rules` | The envelope with the [rules of an application](#rules-of-an-application). The answer says whether they count or wait |
| `POST /v1/account-profiles` | An envelope with the names of the accounts in one observation, after the observation itself |
| `POST /v1/device-profiles` | The same for the serial numbers and users of computers |

The payload with the names has the type `application/vnd.xgrc.account-profiles.v1+json`. The server checks each name against its [digest](#digest-of-a-name) and doesn't put it into the ledger:

```json
{
  "observationId": "<UUID>",
  "source": { "id": "entra", "kind": "directory", "collectorVersion": "0.1.0" },
  "fact": "directory.accounts",
  "scope": "acme/entra",
  "profiles": [
    { "accountId": "8f2c", "name": "Ada Smith", "email": "ada@example.org", "login": "ada", "salt": "<64 hex digits>" }
  ]
}
```

For computers, the type is `application/vnd.xgrc.device-profiles.v1+json`, and the [digest](#digest-of-a-computer) has its own form. The other fields are the same:

```json
{
  "profiles": [
    { "deviceId": "7", "model": "MacBook Air", "serialNumber": "C02X1", "email": "ada@example.org", "salt": "<64 hex digits>" }
  ]
}
```

## Ledger

The server adds each accepted envelope to one append-only ledger. Entries are numbered from 1 without gaps. The entry hash is the SHA-256 of these bytes, with big-endian integers:

| Bytes | Content |
| --- | --- |
| 15 | `xgrc-ledger-v1` and a line feed |
| 8 | Sequence number |
| 1 | Kind, see the next table |
| 8 | Recording time in epoch milliseconds |
| 32 | Hash of the previous entry, or zeros for the first |
| 32 | SHA-256 of the envelope text in UTF-8 |

| Kind | Entry | Payload type |
| --- | --- | --- |
| 1 | `OBSERVATION` | `application/vnd.xgrc.observation.v1+json` |
| 2 | `SOURCE_REGISTERED` | `application/vnd.xgrc.source-registration.v1+json` |
| 3 | `SOURCE_REVOKED` | `application/vnd.xgrc.source-revocation.v1+json` |
| 4 | `POLICY_PUBLISHED` | `application/vnd.xgrc.policy-publication.v1+json` |
| 5 | `POLICY_RETIRED` | `application/vnd.xgrc.policy-retirement.v1+json` |
| 6 | `RISK_RECORDED` | `application/vnd.xgrc.risk.v1+json` |
| 7 | `VENDOR_RECORDED` | `application/vnd.xgrc.vendor.v1+json` |
| 8 | `SYSTEM_RECORDED` | `application/vnd.xgrc.system.v1+json` |
| 9 | `TASK_RECORDED` | `application/vnd.xgrc.task.v1+json` |
| 10 | `SCOPE_RECORDED` | `application/vnd.xgrc.scope.v1+json` |
| 11 | `POLICY_ACKNOWLEDGED` | `application/vnd.xgrc.policy-acknowledgement.v1+json` |
| 12 | `METHOD_RECORDED` | `application/vnd.xgrc.method.v1+json` |
| 13 | `ASSET_RECORDED` | `application/vnd.xgrc.asset.v1+json` |
| 14 | `CONTROL_DECIDED` | `application/vnd.xgrc.control-decision.v1+json` |
| 15 | `LINK_RECORDED` | `application/vnd.xgrc.link.v1+json` |
| 16 | `APPLICABILITY_APPROVED` | `application/vnd.xgrc.applicability-approval.v1+json` |
| 17 | `POLICY_REVIEWED` | `application/vnd.xgrc.policy-review.v1+json` |
| 18 | `COMPUTER_RECORDED` | `application/vnd.xgrc.computer.v1+json` |
| 19 | `CHANGE_PROPOSED` | `application/vnd.xgrc.proposal.v1+json` |
| 20 | `PROPOSAL_DECIDED` | `application/vnd.xgrc.proposal-decision.v1+json` |
| 21 | `ROLES_RECORDED` | `application/vnd.xgrc.roles.v1+json` |
| 22 | `AUDITOR_ADMITTED` | `application/vnd.xgrc.auditor-admission.v1+json` |
| 23 | `PERSON_RECORDED` | `application/vnd.xgrc.person.v1+json` |
| 24 | `ACCOUNT_RECORDED` | `application/vnd.xgrc.account.v1+json` |
| 25 | `DATA_RECORDED` | `application/vnd.xgrc.data.v1+json` |
| 26 | `CONTROL_OWNER_RECORDED` | `application/vnd.xgrc.control-owner.v1+json` |
| 27 | `INCIDENT_RECORDED` | `application/vnd.xgrc.incident.v1+json` |
| 28 | `INCIDENT_NOTED` | `application/vnd.xgrc.incident-note.v1+json` |
| 29 | `INCIDENT_RULES_RECORDED` | `application/vnd.xgrc.incident-rules.v1+json` |
| 30 | `INCIDENTS_CONFIRMED` | `application/vnd.xgrc.incident-statement.v1+json` |
| 31 | `RETENTION_RECORDED` | `application/vnd.xgrc.retention-rules.v1+json` |
| 32 | `CONTENT_HOLD_RECORDED` | `application/vnd.xgrc.content-hold.v1+json` |
| 33 | `CONTENT_ERASED` | `application/vnd.xgrc.content-erasure.v1+json` |
| 34 | `ACCESS_REVIEW_STARTED` | `application/vnd.xgrc.access-review.v1+json` |
| 35 | `ACCESS_DECIDED` | `application/vnd.xgrc.access-decisions.v1+json` |
| 36 | `OTHER_ACCESS_REVIEWED` | `application/vnd.xgrc.other-access-result.v1+json` |
| 37 | `ACCESS_REVIEW_CLOSED` | `application/vnd.xgrc.access-review-closing.v1+json` |
| 38 | `ACCESS_REMOVED` | `application/vnd.xgrc.access-removal.v1+json` |
| 39 | `AREA_RECORDED` | `application/vnd.xgrc.area.v1+json` |
| 40 | `LINK_DRAFTED` | `application/vnd.xgrc.link-draft.v1+json` |
| 41 | `RULES_DECIDED` | `application/vnd.xgrc.rules-decision.v1+json` |
| 42 | `AI_ENTRANCE_RECORDED` | `application/vnd.xgrc.ai-entrance.v1+json` |
| 43 | `FACTS_RECORDED` | `application/vnd.xgrc.facts.v1+json` |

Source registrations are in the same ledger. A key can sign observations only between its registration and its revocation. Whether the answers of a source count is a separate decision, described in [Second person](#second-person).

## Records of the company

The server signs these documents in the name of the signed-in person. Each document has the full state after one change:

- **Policy publication.** One approved version with its text, authors, approver, and dates. The text is a set of rules, a Markdown document, or the SHA-256 of a file. Drafts aren't evidence and stay out of the ledger.
- **Policy retirement.** The end of a policy.
- **Method.** The names of the levels, the classes of data, the table for risks, the limit, and who decides about higher risks. While the method names nobody, the owner of the area `decisions` decides. `dueDays` has the days for a repair of each severity. `classes` goes from the least to the most sensitive. The `id` of a class is permanent.
- **Data.** One kind of data with the ID of its class in `dataClass`, its owner, and whether it is about people. The kinds in the packaged catalog count as revision 0.
- **Risk.** Positions in the method that was in use. With `rated: false`, nobody has rated the risk, and the positions are only starting values. The record also has the decision, the protections, and an optional estimate in money. `dueBy` and `doneOn` belong to a plan to mitigate or avoid. `transfer` has either a name or the ID of a vendor. `avoidance` says what the company stops or does not start. A new method never changes an old rating.
- **Vendor.** The data it gets, what it can change, which systems stop without it, and what the company received from it. Each document it sent has a place or an uploaded file, or both. When the file stays with the company, `documentHash` can give its SHA-256.
- **System.** What does one job together, its owner, who operates it, the data inside, and rules that assign assets to it. A system outside the audit has a reason. [Recovery](#recovery) explains `impact` and `needs`.
- **Asset.** Keeps an asset apart from another one that looks the same, or says that nobody uses it any more. It can have an owner of its own.
- **Control owner.** Who answers for a control.
- **Area.** The person who answers for one of the five areas in `areaId`. This counts at once, without the consent of the person. A record without `owner` says that the person refused. The same person can't have the areas `security` and `decisions`. After the first record of `decisions`, another owner needs a proposal and an approver who didn't propose it. That can be the new owner. Before the owner has signed in, a new account for this number needs the same. Somebody whose person record has `leftOn` can't accept a risk. A system, vendor, risk, or task without `owner` belongs to the owner of its area.
- **Control decision.** A control that doesn't apply, an exception, or a person who vouches for something that no source sees.
- **Link.** What the company decided about one link between a requirement and a control. See [Links](#links).
- **Link draft.** A link that somebody suggests. It never changes a status. Without `requirementId`, it says that nothing in the framework fits the control.
- **AI entrance.** Whether people may work through an AI, and with which clients of the identity provider. See [Work through an AI](#work-through-an-ai).
- **Applicability approval.** The digest of the statement of applicability that somebody approved.
- **Policy review.** Somebody found a version still right.
- **Computer.** The number of the person who has it, or when it came back and was wiped. It goes to another person only after both.
- **Task.** Repeated work with its last completion and proof. A task with the topic `correction` has no `intervalMonths` and is done once. After that, `checkOn` is the day to look whether it worked, and `checked` is the answer.
- **Scope.** Whether the company works by a framework (`inUse`), the chosen sections and the requirements that were left out, with reasons.
- **Person.** The accounts of one person, and the day the person left. The person is a number, because the ledger is permanent. `staysDespite` lists accounts that are closed although the person still works here. `erased` says that the server deleted the name. The server also writes such records by itself, with the author subject `xgrc:server`.
- **Account.** The purpose of an account that a program or several people use, and who answers for it.
- **Access review and its decisions.** Somebody looks at all accounts. [Access reviews](#access-reviews) explains them.
- **Incident.** A report, or an incident with its level, times, systems, data, and decisions. [Incidents](#incidents) explains it.
- **Incident note.** One line of the timeline. The numbers start at 1 for each incident.
- **Incident rules.** The levels from the worst to the mildest, and the duties to tell somebody. Each duty has a start and a time in minutes. Those in the packaged catalog count as revision 0.
- **Incident statement.** Somebody confirmed the list of incidents for a period. It has the numbers and a digest of the list.
- **Retention rules, content hold, content erasure.** How long files and texts stay, what stops their deletion, and which are gone. [Files and private texts](#files-and-private-texts) explains them.
- **Policy acknowledgement.** Somebody read a version. It has a salted digest and no name, so the server can forget the person.

An owner in these records has one of three forms:

| Fields | Meaning |
| --- | --- |
| `subject`, `name`, and an optional `personId` | Somebody who accepted |
| `personId` | Somebody who was chosen and has not accepted. The ledger has no name then |
| `name` | A team, or somebody without an account |

When somebody changes the importance of a system or vendor, `calculated` in `override` keeps what the calculation said that day. A lower importance has no effect while the present calculation is higher than that. A new override can't state more than the present calculation.

A verifier replays them, and the documents of the next section, in ledger order with the rules of the `register` module and rejects a package that breaks one:

- Versions and revisions grow by one.
- A policy approved by one of its authors has a reason. A policy approved by somebody else has none.
- A statement ID that was removed never returns.
- A retired policy never returns.
- Only the person who records an acceptance, a review, or a completion can make it, and nobody can do it for an earlier date.
- An asset rule belongs to one system only.
- Each kind of data has a class of the present method. No method can drop a class that data still has, or bring back the ID of a removed class.
- A system or vendor can't get a kind of data that doesn't exist or is closed. A kind that one of them has can't be closed.
- A plan for a risk over the limit has a date, at most one year ahead.
- An account belongs to one person at most, and never to a person and a purpose together.
- Only somebody who left can be erased. Nobody can undo it.
- Leaving out a requirement has no effect when the packaged framework does not allow it.
- The time in the document is at most 5 minutes away from `recordedAt`.

### Work through an AI

A person who used an AI has `"through": "AI"` next to `subject` and `name`. Without this field, the person used the screen. A verifier rejects a document with it:

- while the last AI entrance record isn't `open`, or before the first one
- when the document has a statement from the next table

| Record | What only the person can say |
| --- | --- |
| Proposal decision | A yes or no to somebody else. Taking the own proposal back is allowed |
| Policy publication, applicability approval, rules decision | The approval |
| Policy review | Every review |
| Risk, vendor | A new acceptance, approval, or vendor review |
| Area | Every change |
| Control decision | That a person vouches for the control |
| Link | Every change |
| Access decisions, other access result, end of an access review | Everything |
| Incident statement | Everything |
| Task | The result of an internal audit |
| Person, auditor admission | That somebody left, or who may read |
| Any record with an owner | That the author now looks after it |
| Link draft | A change of what a person wrote or removed |
| AI entrance | Everything |

A policy acknowledgement and the end of a source have no `Person`, so the ledger can't show how they were made. The server refuses them from an AI.

### Files and private texts

The ledger is permanent. Content that can be personal or secret is stored outside of it, and the ledger has the digests:

- An uploaded file has `documentHash`, the SHA-256 of its content, with `mediaType` and `size`. A proof has either a `file` or a `location`.
- A private text has a `digest`. The titles, reasons, and notes of incidents, the results of tasks, the names of holds, and the reasons for erasures are private texts.

The digest of a private text is the SHA-256 of these bytes, as lower-case hex:

| Bytes | Content |
| --- | --- |
| 13 | `xgrc-text-v1` and a line feed |
| 32 | Salt |
| 4 | The length of the text in bytes, big-endian |
| n | The text in UTF-8 |

An entry `CONTENT_ERASED` says that content is gone. The `cause` is one of these:

- `REQUESTED`: somebody asked for it. It has a reason and needs a second person.
- `RETENTION`: its time was over. The server writes it with the author subject `xgrc:server`, and a verifier rejects it when it came too early.

The time counts in months from these days:

- For a file or text of a task: the next completion, or the end of the task. For a correction: the end of its last incident.
- For a vendor's file: the day the vendor's record no longer has it, or the end of the work with the vendor.
- For an incident: the day it was closed or dismissed.
- For the name of a person who left: the last day, or the day somebody entered it when that is later.
- For the name of a hold: its end.
- For anything in a proposal: the decision about it, also when it was refused.

Content stays longer while one of these is true:

- Another record needs it.
- It belongs to an audit period of a framework in use that hasn't ended, or ended less than 12 months ago.
- A hold keeps it. This stops a requested erasure too.

The files of policies are never erased. When a new document points to erased content, somebody uploaded it again, so the package must have it.

### Incidents

A verifier rejects a package that breaks one of these rules:

- The numbers in `incidentId` have no gap. The first record is only a report, so it comes without an assessment and without the answer `NO` about personal data.
- The author and the time of the report never change. Only the lead of the program assesses a report.
- No time is in the future. `began` isn't after `noticed`, `awareAt` isn't before it, `stopped` isn't after `restored`, and `dataLostSince` isn't after `stopped`. Without `stopped`, it isn't after `noticed`.
- Closing needs the time of containment, the time of recovery when something had stopped, the cause or `causeUnknown`, and the lessons. It also needs corrections or a reason for none, an answer about personal data, and a decision about each duty.
- A closed incident changes only after somebody opened it again.
- Telling somebody needs a proof. Telling nobody needs a reason and a second person. That decision ends when it later turns out that personal data was affected.
- A level or duty that an incident used can't disappear from the rules. A removed ID never comes back.
- That a correction worked is recorded on the day of `checkOn` at the earliest. One that didn't work needs another one first.

The clock of a duty with `NOTICED` starts at `noticed`. With `AWARE`, it starts at `awareAt`. For a duty that isn't only about personal data, it starts at the first assessment as an incident, or at `awareAt` when that is earlier.

An incident statement repeats what the ledger shows about the reports from `from` to `to`, in UTC days. `from` is at the earliest the day of the first ledger entry. Its `digest` is the SHA-256 of a domain line, `xgrc-incidents-v1` and a line feed, and then four texts for each report in the order of the numbers:

- the incident ID
- `REPORTED`, `DISMISSED`, or `INCIDENT`
- the ID of the level, or `null`
- `reportedAt`

Each text has its length in UTF-8 bytes and a colon in front of it.

`sourcesWatched` counts the sources that counted at some time in the period. `gapDays` counts the days on which at least one source that counted all day finished no observation, and the days without any counting source. Both use the entries before the statement. A verifier counts them again when the package has all observations of these days.

### Recovery

`impact` in a system says what an outage does, in minutes: `mtdMinutes` until the harm isn't acceptable any more, `rtoMinutes` until it has to work again, and `rpoMinutes` of data that may be lost. With `rebuildable`, somebody can create the data again, and `rpoMinutes` is absent. `needs` lists the systems without which it stops.

`downtime` in the method turns `mtdMinutes` into an importance. The more important of the outage and the data counts. A system without an answer isn't rated, unless its data alone makes it critical.

A completed task with the topic `restore-test` has `restores`: for each system, how long it took and how much data was missing. An incident shows the same, from `stopped` to `restored` and from `dataLostSince` to `stopped`. The latest one counts. An outage without `dataLostSince` is compared with `rtoMinutes`, but it is no proof of a restore.

### Access reviews

1. **Start.** An access review has every open account of every place that a counting source reads, as in the newest answers. The list stays as it was at the start. `person` is the number of a recorded person, or the key of the first account for somebody without a record.
2. **Decide.** Access decisions say for each account whether it stays. `personId` is the number of whoever decides.
3. **Look elsewhere.** An other access result is about accounts that no source reads. `number` is the position in `others`, from 1.
4. **Close.** Everything is decided.
5. **Remove.** An access removal is the first complete answer in which accounts are gone or closed after the decision. The server writes it with the author subject `xgrc:server`.

A flag says why an account needs a closer look:

| Flag | Meaning |
| --- | --- |
| `LEFT` | The person left |
| `NO_PERSON` | Nobody answers for the account. The provider doesn't call it an account of a program |
| `ADMINISTRATOR` | The source says so |
| `IDLE` | The last sign-in was more than 90 days ago |
| `NEW` | The last finished review had this place, but not this account |

A verifier rejects a package that breaks one of these rules:

- The list has every open account with the right person and flags. A verifier builds it again when the package has all observations of the 2 days before. It uses the facts of that time. For an application, they are unknown only when somebody agreed to its rules and this version of the verifier can't use them any more. A verifier can't compare the accounts of such an application, so it says so in a warning. The lists of all other sources still have to be right. Only the person behind an account can differ there, because an account in the application can join two others.
- A review starts only when every source of accounts has a complete list from the last 2 days.
- `notCovered` names each open system in the audit that is neither in `places` nor in `others`.
- One review is open at a time, and nobody can cancel it. It is due within 92 days.
- The reviewer of the place or the lead of the program decides. An approver decides only about accounts of the reviewer.
- Nobody decides about an own account while another lead or approver exists. All accounts of the same person in the list count as own.
- Keeping an account with a flag needs a reason. So does keeping one after a decision to remove it.
- The `seenAt` of an access removal belongs to an answer that really shows the end. For an application whose rules of that time are unknown, a verifier marks the end as unchecked and names the account in a warning. The list has to be one that had the account before.

### Second person

One person may make protection stronger. Making it weaker, or changing what it is measured by, takes two. These documents show who decided:

- **Proposal.** One or more records that wait for a second person and have no effect yet. The author and the time of each record equal those of the proposal. The optional `reason` says why somebody wants a change whose record has no reason of its own, such as a postponed task. Each record has the field `record`, such as `SYSTEM`, in front of its usual fields. The admission and the removal of a source exist only in a proposal.
- **Proposal decision.** Somebody confirms or refuses a proposal. After a confirmation, its records take effect in their order. `ownReason` says why somebody confirmed their own proposal.
- **Roles.** What the identity provider gave to a person, as the server saw it at a sign-in. `personId` is the number of this person, or missing in older records. When a record says that this number left, the rights of the sign-in end with it.
- **Auditor admission.** An auditor may read until a date.

A verifier rejects a package in these cases:

- One person alone recorded a change that needs two.
- Somebody decided without the right to do so. An approver confirms. Changes of high risks are for the decider, so a proposal with a risk contains only risks. When the decider proposed one, an approver confirms it.
- A proposal was decided twice, or after a newer proposal about the same record had replaced it.
- Somebody confirmed their own work without a reason, or gave a reason for the work of somebody else.
- Somebody confirmed their own work while another approver was there. The ledger proves it when that approver signed in or recorded something during the 30 days before. This also applies to policies.
- Somebody made a change or decided after a record said that they left. This can be proven when the roles have a `personId`.
- Somebody recorded their own leaving.
- Somebody confirmed alone who has the last word about high risks.
- An admission is for a source or a key that isn't registered, or a removal is for a source that nobody has revoked.
- An admission lists something that the source has never read. This can be proven only when the package has all observations of the source.

The answers of a source count from the confirmation of its admission to the confirmation of its removal. A revoked source still counts. Its last answers grow old, but the failures in them don't disappear.

`scopes` in an admission lists what the source had read. An entry is a full `scope` or its part before a slash, so `123456789012` also stands for `123456789012/eu-west-1`.

### Facts from the records

The register becomes facts such as `register.policies` and `register.tasks`, calculated for `assessedAt`. The fact `register.assets` also uses the assets that the sources reported. Ordinary checks apply to them. They aren't stored, because anybody can derive them from the ledger. A collector can't report facts of the kind `register`.

For each fact and scope, the assets come from the latest observation and the latest complete one, because a failed read must not empty the inventory. Only observations with documents in the package count, ordered by `finishedAt` and then by sequence number.

When several sources report an equal identity, such as an ARN, they mean the same asset. An equal alias, such as the ID of a virtual machine, counts too. A similar name is never enough, and an asset record can keep two of them apart. The smallest identity of the group stands for the asset, compared by UTF-16 code units.

### Accounts and people

A catalog fact with `accounts: true` lists the accounts of one place. The item ID is the permanent ID that the provider gave. The query parameter `issuer` says where these IDs are valid. Names and addresses aren't in the ledger. Each item has a `profileDigest` instead.

Accounts are joined in these ways:

- **Exact numbers.** `linkIssuer` and `linkId` of one account equal the `issuer` and the item ID of another. The same `issuer` and item ID in two scopes also mean one account.
- **The word of the company.** A person record lists both accounts.

Everything that is joined belongs to one person, also when the company recorded several. An account of the kind `person` or `guest` in a directory is a person without any record, unless it has a purpose.

Somebody left in one of these cases:

- `leftOn` is set.
- A directory account of the person isn't `active`.
- A recorded directory account is missing from a complete answer.
- An account points to a number that a directory with a complete answer doesn't have. This says nothing at Google, where all companies share one `issuer`.

The last three cases don't count for an account in `staysDespite`.

For each kind and scope, the newest answer of a counting source is used. With equal times, the source ID that sorts last decides. The result is these facts:

| Fact | Items |
| --- | --- |
| `register.leavers` | Everybody who left, with the number of `openAccounts` |
| `register.accounts` | Active accounts without a person, except those of the kind `service`. `owned` is true when the account has a purpose, and the person who answers for it has a record and didn't leave |
| `register.sign-in-places` | Each `linkIssuer` of an active directory account. `connected` is true when a counting source reads this directory |

The facts are incomplete when an answer is incomplete or older than 2 days, or when a counting source never listed its accounts. A counting application without rules is such a source too. For `register.sign-in-places`, only directories matter. The first two are also incomplete without any directory, and when a person with open accounts was only in a directory that nobody reads any more.

### Computers and people

A catalog fact with `devices: true` lists the computers in one device management tool. The item ID is the permanent ID in this tool. Model, serial number, and address aren't in the ledger. Each item has a `profileDigest` instead. The query parameter `personalComputersLeftOut` counts the private ones, if the tool marks them.

A computer is the same one in a record and in a tool, or in two tools, when the serial number is equal. Case and spaces around it don't matter. A number doesn't count when it has fewer than two different letters or digits, or when its letters and digits are one of these: `NONE`, `NA`, `NULL`, `EMPTY`, `UNKNOWN`, `INVALID`, `DEFAULT`, `DEFAULTSTRING`, `NOTSPECIFIED`, `NOTAPPLICABLE`, `NOTAVAILABLE`, `SERIAL`, `SERIALNUMBER`, `SYSTEMSERIALNUMBER`, `CHASSISSERIALNUMBER`, `OEM`, `TOBEFILLEDBYOEM`, `123456789`, `1234567890`, or `0123456789`. Its user in the tool is the person with an account that has the same address as email or login. The name in the tool counts only when the day of `lastContactAt` in UTC is after `issuedOn` in the record. For a computer without a person, `wipedOn` takes this place, or `returnedOn` before the wiping.

Names can be erased, so this part also needs `devices.json` and `profiles.json`. The result is these facts:

| Fact | Items |
| --- | --- |
| `register.computers` | Each computer. `holderWorksHere` is false when the person in the record or the person in the tool left |
| `register.computer-returns` | The same computers, with `returned` and `wiped` from the record |
| `register.computer-holders` | Each computer in a tool. `assigned` is true when its user is known, when a record says who has it, or when a record says that nobody has it and the tool has no address that counts |

The first and the last one are incomplete in these cases:

- An answer of a tool is incomplete or older than 2 days, or a counting source never listed its computers.
- A computer has no entry in `devices.json`.
- A list of accounts is missing, and a person depends on it.
- Only for `register.computers`: `assigned` of a computer is false. The unknown user can be somebody whose account was deleted.

`register.computer-holders` is also incomplete without any tool.

### Digest of a name

The digest is the SHA-256 of these bytes, as lower-case hex:

| Bytes | Content |
| --- | --- |
| 16 | `xgrc-profile-v1` and a line feed |
| 32 | Salt |
| 4 + n, six times | The length in bytes and the UTF-8 text of the kind, scope, account ID, name, email address, and login |

Numbers are big-endian. An unknown text is empty. The salt is secret. Without it, trying many names against the digest finds nothing. When the server deletes the name and the salt, the digest stays in the ledger and no longer leads to a person.

### Digest of a computer

The digest has the same form as that of a name, with these bytes:

| Bytes | Content |
| --- | --- |
| 15 | `xgrc-device-v1` and a line feed |
| 32 | Salt |
| 4 + n, five times | The length in bytes and the UTF-8 text of the scope, device ID, model, serial number, and email address |

### Links

The packaged catalog has ready links in `needs` and `helps`. The company changes them one at a time. A link record has these fields:

| Field | Meaning |
| --- | --- |
| `frameworkId`, `requirementId`, `controlId` | What the link connects. All of them are permanent IDs |
| `origin` | `XGRC` for a record about a ready link. `NIST`, `PERSON`, or `AI` for a link of the company, by who suggested it |
| `revision` | Counts from 1. A ready link and a link of the company between the same two have separate revisions |
| `linked` | `false` when the link is off |
| `needed` | Whether the requirement can't do without the control. A record that turns a ready link off says here how strong this link was |
| `reason` | Why. The auditor sees it |
| `recordedBy`, `recordedAt` | Who recorded it and when. Whoever confirmed it is in the [decision about the proposal](#second-person) |

These links count for a requirement, in this order:

1. The ready links, first `needs` and then `helps`. A ready link is left out when its newest record has `linked: false`. This record doesn't cover a link that the catalog made stronger later: with `needed: false`, it turns off only a link in `helps`.
2. The links of the company whose newest record has `linked: true`, in the order of their first records.

When both lists have the same control, only the stronger link counts, at the place of the ready one. A needed link to a control that the catalog doesn't have makes the requirement `UNKNOWN` at best. A record about an unknown requirement has no effect.

A link record needs a second person when it has `needed: true`, or when the revision before it had.

A link draft has the same fields without `linked`. `closed: true` says that nobody wants it any more. A draft also ends when the company records the link itself.

### Facts of the server

The rules in `catalog/` can change with an update of XGRC or with the files of the company. So the server writes down which facts they let sources report. It does so at its first start, and at a later start only when the facts are others:

| Field | Meaning |
| --- | --- |
| `revision` | Number of this record, from 1 |
| `facts` | JSON as a text: a list with every fact, in the order of the IDs |
| `recordedBy`, `recordedAt` | The server with the subject `xgrc:server`, and the time |

Each fact has `id`, `asset`, `accounts`, `devices`, `restorePoints`, `optional`, and `attributes`, with the meaning of the [catalog](catalog.md). Titles and other texts for people aren't in it, so another wording doesn't add a record. The facts of the register and the ones that applications bring aren't in it either.

- The facts count from this entry until the next record.
- No record repeats the facts of the one before it.
- After the last entry, the facts of the files in `catalog/` are the ones of the last record.
- In a ledger without any record, the files in `catalog/` count for every entry.
- When a record has no list of accounts for a kind and another record has one, a warning says from when to when it was missing. Access reviews from this time leave these accounts out.

### Rules of an application

The collector of an application signs the file with its rules, exactly as the application gave it:

```json
{ "content": "format: 1\nfacts: ...", "sentAt": "2026-12-30T10:00:00Z" }
```

The file counts for nothing until an approver has agreed. A rules decision has these fields:

| Field | Meaning |
| --- | --- |
| `application` | The kind of the source, which begins every ID in the rules |
| `revision` | Number of this decision about the application, from 1 |
| `digest` | SHA-256 of `content` in UTF-8, in lower-case hex |
| `agreed` | `true` for a yes, `false` for a no |
| `envelope` | For a yes, the envelope of the collector as a text. `null` for a no |
| `decidedBy`, `decidedAt` | An approver, and the time |

- The envelope is signed with the key of a source of this kind that was active at this entry.
- The last yes counts. A no changes nothing about it.
- `decidedBy` has the approver role at this entry. A second person isn't needed.

The facts in use at any point of the ledger are the ones of the last [record of the server](#facts-of-the-server), and on top of them the file of the last yes for each application, in the order of their names. An application is left out when the server has facts of this kind itself, or when its rules can't be loaded. The statuses come from the files in `catalog/`, together with the last yes for each application.

An observation has to match the facts in use at its own entry. When later rules no longer have its fact, or have it with other attributes, the observation is still valid, but it says nothing about the present statuses. It also replaces the answer before it.

### Digest of the statement of applicability

The statement has one row for each requirement that its framework allows to leave out, in the order of the packaged catalog. A row consists of these texts:

- the requirement ID
- `true` when it applies, or `false`
- the reason to leave it out, or `null`
- `controls`, then the ID of each linked control in the order of the [links](#links)
- `risks`, then the ID of each open risk with a protection among these controls, in the order of their first records

Each text has its length in UTF-16 code units and a colon in front of it. The text `A.7.1` becomes `5:A.7.1`. The digest is the SHA-256 of all of them in UTF-8, without separators, as lower-case hex.

## Checkpoint

A checkpoint contains the last sequence number and its hash. The server signs one every day when the ledger has grown. With a timestamp authority configured, an RFC 3161 token covers the SHA-256 of the checkpoint envelope text. The server also writes each checkpoint to an archive directory outside the database.

## Audit package

A ZIP file with these entries. All are required, except that `files/…` appears only when a record refers to a file. A verifier rejects a package with other files:

| File | Content |
| --- | --- |
| `manifest.json` | Signed envelope with the package manifest. It has the SHA-256 of every other file |
| `ledger.jsonl` | One ledger entry per line, from 1 to the head. Observations recorded before `evidenceFrom` keep their hashes and omit `document`. All other entries have it |
| `checkpoints.jsonl` | One stored checkpoint per line |
| `catalog/…` | The exact rules used for the statuses. `catalog/applications/` has the [rules of applications](#rules-of-an-application) in use, as `<application>.yaml` or `<application>.json` |
| `files/…` | The files of policies and uploaded files. The filename is the SHA-256 of the content, without an extension. Every file that a record refers to is present unless it was erased, and no other |
| `profiles.json` | The names of accounts |
| `devices.json` | The serial numbers and users of computers |
| `names.json` | The names of uploaded files |
| `texts.json` | The private texts |
| `index.html` | A page to read the package without tools |
| `README.txt` | How to verify the package |

The manifest lists the status of each control, and of each requirement in the frameworks that the company works by. Without a scope record, `startsInUse` in the catalog decides. Results of other frameworks make a package invalid. A status counts only observations that have their documents in the package and come from sources that count. For each check, source, and scope, the latest `finishedAt` counts. The higher sequence number decides a tie.

`profiles.json` has one object with one list. The list is empty when there are no names:

```json
{
  "profiles": [
    {
      "account": { "kind": "directory", "scope": "acme/entra", "accountId": "8f2c" },
      "name": "Ada Smith",
      "email": "ada@example.org",
      "login": "ada",
      "salt": "<64 hex digits>"
    }
  ]
}
```

Each account appears once at most, and must be in the newest answer of a counting source. Its digest must equal `profileDigest` there. Otherwise a verifier rejects the package. Accounts without a name are allowed and counted, because a name can be erased. The names of erased people stay out of the file.

`devices.json` follows the same rules for computers:

```json
{
  "devices": [
    {
      "device": { "scope": "fleet.example.com/fleet", "deviceId": "7" },
      "model": "MacBook Air",
      "serialNumber": "C02X1",
      "email": "ada@example.org",
      "salt": "<64 hex digits>"
    }
  ]
}
```

`names.json` and `texts.json` have one list each, and an empty one when there is nothing:

```json
{ "names": [{ "documentHash": "<64 hex digits>", "name": "login-log.txt" }] }
```

```json
{ "texts": [{ "digest": "<64 hex digits>", "salt": "<64 hex digits>", "text": "Strange sign-in" }] }
```

Both have exactly the content that the records refer to and that nobody erased, each once. A verifier rejects a package with a missing entry, an erased one, or a text that doesn't fit its digest. The names aren't in the ledger, so only the signature of the manifest covers them.

These rules keep a package unambiguous:

- `catalogFiles` gives the loading order. `catalogDigest` is the SHA-256 of the hex SHA-256 of each filename and each file content, in that order.
- A verifier rejects a ZIP with a comment, directory entries, or data around it.
- `recordedAt` never decreases. `assessedAt` isn't earlier than the last entry.
- The organization is the same in the manifest and in the checkpoints.
- The server key is never the key of a source.

| Item | Limit |
| --- | --- |
| Package | 2 GiB |
| Expanded size | 64 MiB plus 100 times the package size |
| `index.html` | 512 MiB |
| `profiles.json` | 128 MiB, 200,000 names, and 1,024 characters in each text |
| `devices.json` | 128 MiB, 200,000 computers, and 1,024 characters in each text |
| Accounts in the newest answers | 200,000 |
| `checkpoints.jsonl` | 20,000 lines |
| Observations with documents | 4 million |
| Sources | 10,000 |
| `names.json` | 32 MiB, 300,000 names, and 200 characters each |
| `texts.json` | 256 MiB, 300,000 texts, and 4,000 characters each |
| Files of policies and uploaded files | 30,000, and 10 MiB each |
| Records of the company | 100,000, and 128 MiB in total. Each record in a proposal counts too |
| Accounts in one access review | 15,000 |

Verification repeats the whole calculation:

1. Check the manifest signature and the hash of every file.
2. Walk the ledger from the first entry to the head and recompute each hash.
3. Check the signature of each document with the key registered for its source at that point.
4. Match every checkpoint with the ledger, and check its signature and timestamp.
5. Compare files, filenames, and private texts with the records.
6. Compare the facts in `catalog/` with the last record of the facts. Build the rules of applications from the decisions in the ledger, and compare them with `catalog/applications/`. Reject the package when one of them has no yes, differs, or is missing. An answer of an application that didn't fit the rules at its place in the ledger is counted in a warning. Its status always comes from the packaged rules.
7. Evaluate the checks from the packaged rules and compare the statuses with the manifest.
8. Compare each name with the digest that the collector signed.

The auditor compares the server key ID and the source key IDs with the values the company gives through another channel. Without that step, the package proves only that it is consistent with itself.
