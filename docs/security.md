# Security model

Use this page to judge whether you can trust XGRC with your company. It has the rights of each
part, and what an attacker gets from it.

```text
Your clouds, servers, repositories           Your server
┌──────────────────────────────┐             ┌────────────────────────┐
│ Collector                    │   signed    │ XGRC server            │
│ a role that only reads       │ ── facts ─► │ no keys of the sources │
│ its own signing key          │             │ its own signing key    │
└──────────────────────────────┘             └───────────┬────────────┘
                                                         ▼
                                             PostgreSQL, archive directory
```

One installation serves one company.

## Parts and their rights

| Part | Can | Can't |
| --- | --- | --- |
| Collector | Read the settings that its list of permissions names, sign facts, and send them | Change the source. Take commands or settings from the server |
| Server | Check and store facts, calculate statuses, sign what people record, sign the state of the ledger once a day | Connect to a source. Sign in the name of a collector |
| Program for [GitHub](../deploy/tickets-github/README.md) or [GitLab](../deploy/tickets-gitlab/README.md) issues | Read the list of open findings, and write issues in one repository or project | Read evidence, or reach a collector |
| `xgrc verify` | Check a package without a network connection | Show that a collector saw the real system |

The server connects only to PostgreSQL, your identity provider, and the timestamp authority if
you set one. A collector takes its settings from its own environment and files. The answer of the
server to a collector is a receipt or an error. For an application, it also says whether its rules are approved, and the
collector then reads again sooner. The answer can't change what the collector reads.

### Collectors

Each collector has a page with every permission and its reason. The catalog lists the attributes
of each fact, and the collector drops everything else before it signs. The server refuses a fact
with another attribute.

Some clouds have no permission that is narrow enough. The role can then open more than the
collector takes, such as the startup scripts of machines. See
[Azure](../deploy/azure/README.md#permissions), [Google Cloud](../deploy/gcp/README.md#permissions),
[Oracle Cloud](../deploy/oci/README.md#rights), and [GitLab](../deploy/gitlab/README.md#role-of-the-token).

An [application](../deploy/app/README.md) says itself what it has, and it brings the rules for it. These rules count
only after an approver has read them, so the application can't make its own check weaker without anybody noticing. It can
still lie about what it has.

The rules come from outside the control of your company. The server takes it only from a connected source. It keeps the last file of each
source and checks one file at a time. It refuses:

- names that XGRC uses itself
- rules for anything else than the application
- texts with invisible characters
- expressions that could take any amount of time or memory

XGRC shows the commands in the file to people and never runs them. Read them before you approve.

To connect, a collector needs a code that works once and for one hour, and it doesn't send this code
over plain HTTP to another machine. Afterwards, the signature identifies the collector. Its answers
count only after a second person has approved the source.

### People

- People sign in through your identity provider with OpenID Connect. XGRC has no passwords.
- Roles come from the token. XGRC refuses a token that is older than one hour.
- The session cookie works only over HTTPS or on `localhost`.
- The web app loads scripts only from the server itself.
- Whoever manages the identity provider decides who gets a role. XGRC records each change of a role
  at the next sign-in.

### AI programs

- The entrance for AI programs is off until an administrator turns it on. See [Work through an AI](ai.md).
- An AI program signs a person in with a client of its own at your identity provider. The server compares the issuer, the
  audience, and the client of each token with every request. The token opens only this entrance.
- The AI has the rights of the person, except for personal statements such as an approval. The services and the ledger
  refuse those.
- What the AI reads leaves XGRC. Where it goes depends on the AI that your company chooses.

## If a part is taken over

### A collector

The attacker can read everything that its role allows, and send false facts as this source. They
can't change the source, send facts as another source, or read anything from the server.

Revoke the source in XGRC. Facts that arrive after that are refused. The earlier ones stay in the
ledger, so don't rely on those since the attack.

### The server

The attacker can read everything in XGRC: open findings, policies, risks, incidents, uploaded files,
and the names of people. This list of weaknesses is valuable, so keep the server inside your network
or behind a VPN.

They can also:

- write false records in the name of the company, such as an approval that nobody gave, because the
  server signs these records;
- leave out new facts;
- change what the pages show, including the commands of a finding. Read a command before you run it.

They can't enter your clouds with anything from the server, give an order to a collector, or sign a
fact in the name of one. An auditor sees a source with another key when they compare the key IDs.

### An AI program

A text of a stranger can make an AI do something that the person didn't ask for. Somebody who steals its token can do
the same for up to one hour. Both can read what the person can read, and do ordinary work in this name. They can't approve
anything, accept a risk, change who has access, or upload a file. A change that makes protection weaker waits for a second
person. The ledger marks each record that came this way.

### The database

The attacker can read the same data as on the server, but not the signing key. The key is a file next
to the server.

- **A changed entry** no longer fits its signature or its hash. The server reports
  `EVIDENCE_DAMAGED`, and `xgrc verify` rejects the package.
- **A removed entry** breaks the chain. Somebody who calculates all later hashes again still can't
  sign a new checkpoint. The copies in the archive directory and earlier packages show the old chain.
- **The newest entries** can disappear without a trace, until a checkpoint contains them. The server
  signs one a day.
- **An approval of a policy** waits 30 seconds outside the ledger. The server signs it together with the
  digest of each draft, and publishes only what it signed. When somebody adds or changes a row, the approval
  fails and the log has a line about it. The server signs the invitation of a collector too.
- **A used approval** doesn't count again. With all rights in the database, the attacker can empty the list
  of used ones. For about five minutes, a server that restarted, or one of several that didn't see the end,
  would then accept a stopped or failed approval.
- **Texts and files** have their digest in the ledger. The server shows a changed one to nobody.
- **Everything else outside the ledger** has no signature. This includes drafts and their authors before the
  approval, the keys of the sources, the statuses on the pages, and the list of people with their sign-ins.
  With false data there, the server can record what somebody does under the wrong name. `xgrc verify`
  evaluates the statuses again and rejects facts with another key.

### The identity provider

Whoever controls it can sign in as anybody with any role. The ledger then has the names of these
people. XGRC can't tell the difference.

## Evidence

1. **The question is part of the answer.** A fact has the calls, their parameters, the time, the number
   of pages, and whether the list was read to its end. The catalog says how a person can look at the
   same thing. A source can't send a command that somebody would paste into a shell.
2. **The collector signs it** with an Ed25519 key that stays on its machine. Administrators of this
   machine can read the key.
3. **The entries form a chain.** Each has the SHA-256 of the one before it.
4. **Checkpoints fix the state.** The server signs the last hash once a day and writes it to a directory
   outside the database. A timestamp authority can confirm the time.
5. **The rules are in the package.** `xgrc verify` evaluates them again and compares the results. The
   server and the verifier use the same code for this. The
   [evidence format](evidence-format.md) describes everything that another program needs.

A status is good only with a recent and complete answer. An incomplete answer can show a failure, but
it never proves a control.

## Two people

One person can make protection stronger. Making it weaker takes two, and the verifier rejects a
package in which one person did it alone. [Roles and rights](roles.md#what-needs-a-second-person) has
the list.

This doesn't stop two people who agree, or somebody who controls the server. So the lead shouldn't
have access to the server.

## Personal data

The ledger is permanent, so it has numbers and digests in place of names from your directories, serial
numbers from your device management tool, private texts, and files. The content is in separate tables and can be deleted. The names of people in decisions
that they made stay in the ledger. See [Files and personal data](personal-data.md).

About people, the directory collectors drop phone numbers, addresses, birth dates, photos, and IP addresses.
The laptop collector drops the name of the computer and its network addresses. It doesn't request apps, browser data, files,
locations, or recovery keys.
XGRC sends nothing to its authors.

## What XGRC can't show

- **That a fact is true.** The signature proves only the sender and the content. A company can point
  its own collector at a false source. To test a fact, look at the same thing yourself. The evidence page and the
  audit package say how.
- **What no source reads.** A region that isn't in the settings, a service without a collector, or an
  incident that nobody reported.
- **When something was recorded,** without a timestamp authority. Every time then comes from the
  server.
- **That the second person looked.** The ledger shows who confirmed and when.

[Check an audit package](audit.md#what-nobody-can-see-in-a-package) has the full list for an auditor.
