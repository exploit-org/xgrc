# Catalog

Use this page to add your own framework, check, source of accounts, or template. The catalog is a set of files with the facts, controls, checks, frameworks, and templates. The built-in ones are in `catalog/src/main/resources/catalog`. Put your own files in a directory and set `XGRC_CATALOG_DIRECTORY`. They are YAML or JSON and end with `.yaml` or `.json`. The server refuses to start with any other file there, except hidden ones. It also refuses a catalog that has an error, and the message gives the reason. A change needs a restart. When it changes what sources may report, the ledger gets [a record of it](evidence-format.md#facts-of-the-server). Without this record, a verifier would reject the answers from before.

You don't need a file for an application that [describes itself](applications.md). Its collector brings the rules, and they count after an approval. If the directory has a file for the same application, this file counts. Your files can't refer to facts and controls that an application brings, because the server doesn't know them at the start. Link such a control to your framework [on its page](audit-preparation.md#link-suggested-requirements).

The whole catalog can have 400 files with 16 MiB together and 5,000 checks, including the built-in ones and those of applications. One file can have 512 KiB.

Each file begins with the version of the format:

```yaml
format: 1
```

XGRC refuses a file without it, and a file with a version that it doesn't know.

These parts can be in any file:

| Part | Content |
| --- | --- |
| `facts` | What a source reports. See [Add a source](#add-a-source) |
| `controls` | What has to be true. See [Add a check](#add-a-check) |
| `frameworks` | Requirements and their ready links to controls |
| `sources` | What people call a kind of source |
| Templates | Starting points for tasks, risks, and policies. See [Add templates](#add-templates) |

## Add a framework

A framework doesn't need code. Each requirement links to controls:

```yaml
format: 1
frameworks:
  - id: customer-baseline
    name: Customer baseline
    version: "1"
    auditModel: attestation
    startsInUse: false
    applicabilityStatement: false
    sections:
      - id: access
        title: Access
        optional: false
        excludable: true
        requirements:
          - id: "1"
            summary: People sign in with MFA.
            needs: [access.mfa]
            helps: [task.access-review]
```

| Field | Meaning |
| --- | --- |
| `auditModel` | `attestation` when an auditor writes a report, `certification` when an auditor issues a certificate |
| `startsInUse` | Whether a new installation works by this framework. The company can change it |
| `applicabilityStatement` | `true` when the company needs a statement of applicability for this framework |
| `needs` | Controls that the requirement can't do without. When one fails, the requirement fails |
| `helps` | Controls that support it. Their failure doesn't break the requirement |
| `nist` | Optional [codes](#codes-of-nist-sp-800-53) that suggest links |

`needs` and `helps` are the ready links. A company adds its own next to them and can turn single ones off, without a file. See [Change the links](audit-preparation.md#change-the-links). When a new version of the file has other links, they reach every requirement.

Use `needs` only for what an auditor would expect exactly there. A requirement may have no control at all. XGRC then says that nothing proves it.

`optional: true` lets the company choose whether the section is audited. `excludable: true` lets it leave out single requirements with a reason. See [Choose the scope](audit-preparation.md#choose-the-scope).

Write summaries in your own words. The texts of ISO standards and the AICPA criteria are under copyright.

## Add a check

A check applies a [CEL](https://cel.dev) expression to each item of a fact:

```yaml
format: 1
controls:
  - id: data.long-backups
    area: Data
    owner: technology
    title: Long backups for databases
    objective: A deleted database can be restored a month later.
    checks:
      - id: aws.rds-backups-30
        title: Every RDS database keeps backups for 30 days
        label: Backups for 30 days
        action: Keep backups for 30 days
        why: A mistake that is noticed after some weeks can no longer be undone.
        severity: medium
        fixes:
          - name: Command
            kind: code
            language: shell
            text: |
              aws rds modify-db-instance --region ${region} \
                --db-instance-identifier ${item} \
                --backup-retention-period 30 --apply-immediately
          - name: Console
            kind: steps
            text: |
              Open ${item} in RDS and choose Modify
              Set the backup retention period to 30 days
        placeholders: { region: region, item: name of the database }
        care: Turning backups on for the first time causes a short outage.
        fact: aws.rds.instances
        expression: readReplica || backupRetentionDays >= 30
        maxAge: P2D
        whenEmpty: nothing
        remediation: Set the backup retention period to 30 days.
        examples:
          proven: { arn: "arn:aws:rds:eu-west-1:123456789012:db:orders", tagOwner: "", tagApplication: "", cluster: "", engine: postgres, storageEncrypted: true, backupRetentionDays: 30, publiclyAccessible: false, readReplica: false }
          broken: { arn: "arn:aws:rds:eu-west-1:123456789012:db:orders", tagOwner: "", tagApplication: "", cluster: "", engine: postgres, storageEncrypted: true, backupRetentionDays: 7, publiclyAccessible: false, readReplica: false }
```

| Field | Meaning |
| --- | --- |
| `expression` | Uses the attributes of the fact and `observedAt`, the time of the observation. Numbers can be added, and texts and lists can't |
| `label`, `action` | Short texts for people. `label` is the protection in a few words. `action` is the button when it fails |
| `why` | What can happen while the check fails, as a fact. It's one sentence with at most 100 characters. When the harm needs something else too, the sentence says it. For something that the provider always does, it says what would be different |
| `severity` | `critical`, `high`, `medium`, or `low`. The method of the company says how many days each may take |
| `fixes`, `placeholders`, `care` | How to repair it. See [Write a fix](#write-a-fix) |
| `appliesTo` | A CEL condition that selects the items to check. When it is missing, each item is checked |
| `quantifier` | `every` item must pass, or `any` one item is enough. The default is `every` |
| `maxAge` | How long one observation proves the check, such as `P2D` for two days, and 1,000 days at most |
| `whenEmpty` | What a complete answer without items means. See the next table |
| `examples` | One item that passes and one or more that fail. With several conditions, list a failing item for each one, so that nobody can drop a condition by mistake. The catalog doesn't load when the check gives another answer |

A check says what is true now. Work that was done late passes, because nobody can change the past. Delays belong to the history. So check for work that is still open after its due date.

| `whenEmpty` | Meaning | Example |
| --- | --- | --- |
| `proves` | The danger itself is absent | An account without long-lived keys |
| `nothing` | There is nothing to protect. This is no success | An account without databases |
| `breaks` | The protection is missing | An account without an audit trail |
| `unknown` | Nobody has recorded anything yet | A policy that isn't written |

### Codes of NIST SP 800-53

A control or a requirement can have codes of [NIST SP 800-53](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final) that say what it's about, such as `nist: [IA-2]` or `nist: [AC-2(1), AC-6]`. When both have the same code, XGRC [suggests a link](audit-preparation.md#link-suggested-requirements) between them. It never links them by itself.

- An enhancement also fits its main code. A control with `AC-2(1)` fits a requirement with `AC-2`, but not the other way round.
- One to three codes are enough. With more of them, the list of suggestions gets long, and nobody reads it.
- The catalog doesn't load with a code that doesn't exist or that NIST withdrew. The file `catalog/src/main/resources/catalog/nist/sp800-53.txt` has all codes and titles of Release 5.2.0. They come from the [public catalog of NIST](https://csrc.nist.gov/projects/cprt/catalog), which is in the public domain.

A framework with codes gets suggestions for every control that has some, also for those of applications. Nobody has to change an application for it.

The codes of our requirements are our own choice. For ISO 27001, they began with the mapping that NIST publishes, and we corrected it by the meaning of our summaries. No auditor has checked them.

### Write a fix

`fixes` lists the ways to repair a failure, with the best one first. Usually that's a command, then Terraform, then the steps in the console. There can be at most 12.

| Field | Meaning |
| --- | --- |
| `name` | The name of the tab, with two words at most |
| `kind` | `code` for something to copy, or `steps` for work by hand with one step on each line |
| `language` | `shell` or `terraform`. Only for `code` |
| `when` | The items that this fix is for. Leave it out when it fits all of them |
| `text` | What to do. It can have places such as `${item}` |

A command does only what its title says and never deletes data. Take it from the documentation of the vendor. A fix never has a secret. In `care`, say in one line what the repair can break.

`./gradlew :integration-tests:commands:commandTest` runs the commands with the command lines of the clouds against emulators. It needs Docker and about 3 GB for the images, so no other task runs it. Add each new command to one of the lists in `CheckedCommands`.

Some fixes fit only one kind of item, such as the command for one of several databases. `when` names a place and the values that fit, such as `when: { engine: [postgresql] }` or `when: { item/1: [folders] }`. With several places, each one has to fit. People don't see a fix for something else. When the item is unknown, they see all of them.

XGRC also leaves out a command or Terraform with a place for an attribute that is empty. For a database outside a cluster, the name of the cluster is empty. So each check needs one fix that always fits, such as the steps in the console.

XGRC fills in the places with what the source reported:

| Place | Value |
| --- | --- |
| `${item}` | The ID of the failed item, such as the name of a bucket |
| `${userName}` | The attribute of the fact with this name. Its type is `string`, `integer`, `identity`, or `alias` |
| `${region}` | The region of the observation. Only for a [source](#give-a-source-its-name) with `region` in its `scope`. For others, take a part of the item or an attribute |
| `${account}` | The account, organization, or group of the observation. Only for a source with `account` in its `scope` |
| `${provider}` | The product that answered, such as `keycloak`. Only for a source with `providers`. It's most useful in `when` |
| `${item/2}` | The second part of a value with slashes. `${item/-1}` is the last part. A slash at the start doesn't count |

`placeholders` has a text for each place, such as `item: name of the bucket`. The fix shows it as `<name of the bucket>` in two situations: when the value is missing, or when it isn't safe to paste.

Anybody can choose the name of a cloud resource, so only plain values get into a fix. They have letters, digits, and the characters `._/:@+=-`, and begin with a letter or a digit. A value with `://` or with `..` between slashes stays out too.

In Terraform, name the resource without `${...}`, because the catalog refuses a place that nothing fills.

## Areas

Each control has an `owner`, which is one of five areas: `technology`, `people`, `contracts`, `security`, or `decisions`. The person who looks after the area answers for the control while it has no owner of its own. The `area` of a control is only a heading, such as "Access."

A task belongs to the area of the control `task.<topic>`, and a policy to the area of `policy.<topic>`. The kinds of data in `method` have an `owner` too. The names of the areas are in `templates/areas.yaml`. The IDs are permanent, because the ledger has them.

## Connect a fact to assets

`asset` puts what a fact describes into the inventory. A fact without it describes no asset.

| Setting | Meaning |
| --- | --- |
| `type` | The type of the asset. Leave it out when each item gives its own type |
| `by: item` | Each item is an asset. The fact needs one attribute with the type `identity` |
| `by: scope` | The whole observation is about one asset. Its name is the scope up to the first slash |
| `local: true` | Only this source knows the name in the scope, such as a hostname. The same name in another source is another asset |
| `names` | Attributes with a name for people, the best first. Without a value, the item ID is the name |
| `tag` | The attribute with the name of the system that the asset belongs to |
| `owner` | The attribute with the person or team that looks after it |

With `optional: true`, a collector can leave the fact out, because not every product behind this kind of source knows it. Keycloak doesn't mark guests. Its collector never sends the list about them. Without it, a list that never arrives is a gap of the source. Use it only when one product can't know the fact at all. The rules of an application can't have it.

With `restorePoints: true`, the recovery rules read the restore points of a cloud. Such a fact has exactly one `identity`, and the attributes `restorable`, `latestRestorableAt`, and `stopped`.

A database with tags has `asset: { type: database, by: item, tag: tagApplication, owner: tagOwner }`.

The types are `database`, `file_store`, `service`, `server`, `entry_point`, `code`, `account`, and `other`. A service runs code without a machine of its own, such as a function. `other` is for everything that fits none of these, such as a door or a payment terminal.

These attribute types help to recognize an asset:

| Type | Meaning |
| --- | --- |
| `identity` | Names one asset in the world, such as an ARN. It can't be empty. Reports with the same identity are about the same asset |
| `alias` | Another exact name that a different source can know, such as the ID of a virtual machine. It may be empty |
| `asset_type` | The type of the item, for facts with assets of different types |

An observation with another value in an `asset_type` attribute is rejected. Don't use a name that two things can share as an `identity` or an `alias`, because XGRC joins them without asking.

## Add a source

For an application that can describe itself, you don't write a collector. See [Connect your own application](applications.md).

You don't have to change the code of XGRC for a new source. Its facts say what it reports, and its collector signs the answers. The part of a fact's ID before the first dot is the kind of the source, such as `bitbucket` in `bitbucket.members`.

### Give a source its name

`sources` says what people call a kind of source. Without an entry, XGRC shows the kind itself.

| Field | Meaning |
| --- | --- |
| `kind` | The first part of the ID of its facts |
| `name` | What people read |
| `vendor` | Optional. The company behind it, with a `name` and other names in `alsoCalled`. XGRC then suggests it as a vendor |
| `group` | Optional. Most companies have only one source of each group. Who has one isn't asked to connect the others |
| `scope` | Optional. A list with `account` when the scope of an observation begins with one, and `region` when a region follows after the first slash |
| `providers` | Optional. The products that report the same facts, when there are several. The scope then ends with a slash and the `id` of the product. Each has a `name`, and can have a `vendor`. `hidesSecondFactor: true` is for a product that never says who has a second factor |

Each kind has one entry. Only one file can have it.

### Say how to see it yourself

`recheck` says how a person sees what a fact reports with their own eyes. The page of the evidence and the audit package show it. Every fact of a collector needs one. The facts of the register have none, because their records are in the ledger.

```yaml
format: 1
facts:
  - id: crm.exports
    title: Exports of customer data from the CRM
    asset: { type: file_store, by: item, names: [name] }
    attributes: { export: identity, name: string, endsAt: timestamp }
    recheck:
      - name: Console
        kind: steps
        text: |
          In the CRM, open Data and then Exports
          Compare ${item} and its end date with this list
    placeholders: { item: the name of the export }
```

It has the same form and the same places as [a fix](#write-a-fix), with these differences:

- It belongs to the fact, because the list is the same for each check.
- It only reads and never changes anything.
- For a source with `providers`, each product needs an entry that fits, such as `when: { provider: [keycloak] }`.

The evidence page is about the whole answer, so `${item}` isn't filled in there.

XGRC shows these texts and never runs them. They come only from the catalog. A collector can't send one, so a source that somebody broke into can't give an administrator a command to paste.

## Add a source of accounts

XGRC finds out who has which account by comparing lists from several sources. A fact with `accounts: true` is such a list. Each item is one account, and the item ID is the permanent number at the provider. Never use a name or an email address as the ID, because both can pass to somebody else.

```yaml
format: 1
sources:
  - { kind: bitbucket, name: Bitbucket, vendor: { name: Atlassian }, group: code, scope: [account] }
facts:
  - id: bitbucket.members
    title: People with an account in Bitbucket
    accounts: true
    asset: { type: account, by: scope }
    attributes: { kind: string, state: string, administrator: string, secondFactor: string, createdAt: string, lastSignInAt: string, linkIssuer: string, linkId: string, profileDigest: string }
    recheck:
      - { name: Console, kind: steps, text: "In Bitbucket, open the settings of the workspace and then Users" }
```

The catalog loads only when the attributes are exactly these, each of the type `string`:

| Attribute | Value |
| --- | --- |
| `kind` | `person`, `guest`, `service`, or `unknown`. Use `service` only when the provider itself says that a program uses the account |
| `state` | `active`, `suspended`, or `deleted` |
| `administrator` | `yes`, `no`, or `unknown` |
| `secondFactor` | `on`, `off`, or `unknown` |
| `createdAt`, `lastSignInAt` | A time such as `2026-12-01T00:00:00Z`, or empty when nobody knows |
| `linkIssuer`, `linkId` | The place and number of the same account in another directory, or both empty. Fill them only when the provider stores this exact number |
| `profileDigest` | Stands for the name and the address. The shared code of the collectors adds it |

To add a source:

1. Add the fact. Its ID starts with the kind of the source.
2. Write a collector that reads all accounts. When a page is missing, report the answer as incomplete.
3. Set the query parameter `issuer` to the place that the numbers belong to. A link from another source must have the same value in `linkIssuer`.
4. Return names and addresses apart from the facts. They go to the server separately and never enter the ledger.

Say `unknown` when the provider doesn't tell something. Don't guess.

Then the account counts in `access.leavers` and `access.account-owners` without another check. Only a source of the kind `directory` says who works for the company. An account from another source belongs to nobody until an exact link or a person's word connects it.

A fact with `devices: true` lists the computers in a device management tool in the same way. The built-in fact `devices.computers` has the exact attributes. Model, serial number, and address of the user travel apart from it.

## Add templates

Templates are starting points for tasks, risks, and policies. They don't change any status. The built-in ones are in the directory `templates`:

| File | Content |
| --- | --- |
| `areas.yaml` | The names of the five areas |
| `blanks.yaml` | The places in policies that somebody has to fill in |
| `incidents.yaml` | Severity levels and notification duties |
| `method.yaml` | The default method, the kinds of data, and the questions about the scope |
| `policies.yaml` | The policies |
| `retention.yaml` | How long content stays |
| `risks.yaml` | Common risks with the controls that reduce them |
| `tasks.yaml` | Repeated work with intervals, sessions, steps, and examples of proof |
| `topics.yaml` | The questions that a policy about each topic must answer |

```yaml
format: 1
controls:
  - id: task.key-ceremony
    area: Keys
    owner: technology
    title: Replacement of the signing key
    objective: The signing key is replaced every year.
    checks:
      - id: register.task-key-ceremony
        title: The signing key was replaced on time
        label: New signing key
        action: Replace the signing key
        why: If the old key leaked, somebody else can still sign with it.
        severity: medium
        fixes:
          - name: Steps
            kind: steps
            text: |
              Create the new key
              Change the programs
              Destroy the old key
        fact: register.tasks
        appliesTo: topic == "key-ceremony" && (done || dueBy <= observedAt)
        expression: done && dueBy > observedAt
        maxAge: P2D
        whenEmpty: unknown
        remediation: Replace the key and record the result.
        examples:
          proven: { topic: key-ceremony, done: true, dueBy: "2027-01-01T00:00:00Z" }
          broken: { topic: key-ceremony, done: true, dueBy: "2026-01-01T00:00:00Z" }
taskTemplates:
  - topic: key-ceremony
    title: Replace the signing key
    purpose: An old key has more chances to leak.
    intervalMonths: 12
    session: leadership-hour
    steps: [Create the new key, Change the programs, Destroy the old key]
    accepted: [A dated note with both key IDs and the people]
    rejected: [A note without a date]
riskTemplates:
  - id: lost-signing-key
    title: The signing key is lost
    description: Nobody can publish a new version of the product.
    first: false
    assets: [code]
    protections:
      - { controlId: task.instructions-check, key: true }
    question: How long would customers wait for a new version?
    blind: Copies of the key; People who can open them
```

| Field | Meaning |
| --- | --- |
| `intervalMonths` | 1, 3, 6, or 12 |
| `session` | Tasks with the same session fit into one meeting. Give them the same interval |
| `accepted`, `rejected` | Proof that auditors usually take, and proof that they often turn down |
| `first` | `true` for risks that nearly every company has |
| `assets` | The asset types that the risk usually threatens |
| `protections` | Controls that reduce the risk. Without a `key` control that works, it doesn't get smaller |
| `question` | Helps to estimate the cost of one event |
| `blind` | What the linked controls don't see, separated by semicolons |

A task proves something only with a control that looks for its topic in the fact `register.tasks`. The control has the ID `task.<topic>`, and the catalog doesn't load without it. Use the same steps in the check and in the template.

Policy templates are under `policyTemplates`. Copy one from `templates/policies.yaml` and give it a new `id` and `prefix`.

| Field | Meaning |
| --- | --- |
| `first` | `true` for the policies to write first |
| `topics` | What the policy covers. Each topic must be in `policyTopics` |
| `answers` | For each question of these topics, the statement that answers it. The catalog doesn't load when one is missing |
| `audience` | Who has to read it: `EVERYBODY`, `ENGINEERS`, or `OWNERS` |
| `why` | One or two sentences about the reason for a section |

A place such as `[[company]]` must be filled in before approval. `policyBlanks` explains each of these places:

| Field | Meaning |
| --- | --- |
| `name` | The text between the brackets |
| `unit` | `hours` or `days` when the value is a number |
| `fill` | `company_name` or `owner_name` when XGRC knows the value |
| `area` | The area whose owner fills the place. Without `fill`, this person is only suggested |
| `usual` | Values to choose with one click. `{domain}` stands for the domain of the company |

`policyTopics` has the questions for each topic. Ask about things that an ordinary policy says, because companies also bring their own documents. `hints` are beginnings of words or phrases in lower case. They help to find the answer, and a person decides.

`scopeQuestions` ask about the company, such as whether it has an office. `whenNo` lists the requirements that usually don't apply then, with a draft of the reason.

There is exactly one `method` in a catalog, so your own files can't add another. It has the scales for risks, the classes of data, and the kinds of data that a new installation starts with. `dataClass` is the ID of a class. `downtime` has two limits in minutes: up to `criticalUpTo` a system is critical, and up to `importantUpTo` it's important. `dueDays` says how many days a repair may take for each severity. A company changes all of this in XGRC. See [The method](risks.md#the-method).

`incidentRules` has the severity levels and the notification duties that a new installation starts with. A catalog has exactly one. The IDs of levels and duties are permanent.

| Field of a duty | Meaning |
| --- | --- |
| `whom` | Who must be notified |
| `note` | On which role, sector, or contract the duty depends |
| `minutes` | The deadline. `null` when the law only says "without undue delay" |
| `startsAt` | `AWARE` when the company is reasonably certain of the breach. `NOTICED` when somebody first noticed the problem |
| `when` | Conditions that must all hold. `personalData: true` leaves out incidents without personal data. `systems` lists the affected systems, and an empty list means all. `minSeverity` leaves out milder incidents |
| `inUse` | Whether the duty counts in a new installation |

The presets are a starting point and no legal advice. Ask a lawyer which duties apply to your company. XGRC counts the time, and never says that nobody has to be notified.

`retention` has the months that XGRC keeps files and private texts: `files` for proof, `incidents` for content of incidents, and `leavers` for names of people who left. `null` means that nothing is deleted.

## Change a fact

Facts list the attributes that may leave a source. A new fact needs a collector that reads it. After release, don't change the attributes of a fact. Give the new set another ID, because older observations are checked against their definition.
