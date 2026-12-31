# Check an audit package

This page is for the auditor. With it, you check a package without a network connection and without access to the company's systems.

You need Java 25 and the `xgrc` program, or its container image `xgrc/cli`. Get the program from the XGRC project, not from the company you audit. Build it from the source: `./gradlew :cli:installDist` writes it to `cli/build/install/cli/bin`.

1. Ask the company for the key ID of its server and of each source. XGRC shows them under **Frameworks > Audit package**. Use another channel than the one the package came through, such as a call.
2. If the company uses a timestamp authority, get the root certificate from that authority.
3. Run the check:

```shell
xgrc verify package.zip \
  --server-key <key ID> \
  --source-key aws-prod=<key ID> \
  --source-key github-main=<key ID> \
  --tsa-ca authority.pem
```

With the container image, `/work` is the directory of the package:

```shell
docker run --rm --network none -v "$PWD:/work:ro" xgrc/cli:0.1.0 verify /work/package.zip \
  --server-key <key ID>
```

| Result | Meaning | Exit code |
| --- | --- | --- |
| `AUTHENTIC` | Everything matches, and all keys are the ones you gave | 0 |
| `CONSISTENT` | The package agrees with itself, but at least one key wasn't compared. Somebody else could have made the package | 0 |
| `NOT VALID` | At least one check failed. The report gives the file, the entry, and the reason | 1 |

Exit code 2 means that the command was wrong or a file couldn't be read, so the package wasn't checked. If Java reports `UnsupportedClassVersionError`, install Java 25.

The page `index.html` in the package shows the same statuses for a browser. `xgrc verify` checks its hash and not its content, so rely on the report.

Read these parts of the report yourself:

- **Look at this** has findings that need an explanation, such as changed rules or a source that waits with failures. An honest company can have them too, so ask about each line.
- **People and their accounts** lists people who left and can still get in, and accounts that nobody answers for. It also lists computers that did not come back, and computers in a device management tool that belong to nobody.
- **Frameworks not in use** lists the ones without results, and who stopped them.
- **High risks** shows what the company decided, whether a plan is late, and whether working controls really lower the risk.
- **Who answers for what** counts what has no owner. Add `--json` to see each owner, and "done by" when it is somebody else.
- **Incidents** lists every report, also those that somebody dismissed. It shows who wasn't told and the days of the audit period that nobody confirmed. It also lists erased files and texts.
- **Access reviews** shows who decided about administrators and people who left, and whether accounts to remove are gone. Systems whose accounts nobody looked at have a list of their own.
- **Reported by the application** stands next to a source and a control when an application describes itself, such as a CRM of the company. Its developer wrote the rules and the application sent the answers, so look at some of these things yourself.
- **Rules of applications** lists who approved the rules of each application and when, which source brought them, and how many versions there were. The package is invalid when nobody approved the rules in it. A warning says when the rules are a file on the server, because the ledger doesn't show who agreed to that. The same warning appears for a file that was there earlier in the audit period. Other warnings say when the rules changed during the audit period, because the last ones decide about all days, and how many answers of an application didn't fit any rules at their time.
- **Work through an AI** says when the company allowed it, and how many records each person made this way. An AI can do ordinary work and prepare changes. The package is invalid when an approval or another personal statement came from an AI. Ask how people check what their AI writes.
- **Decisions of the company** has every link between a requirement and a control that the company added or turned off, with the reason and the people who recorded and confirmed it. It also says when a link began as a suggestion of NIST SP 800-53 or of an AI. The ready links come with XGRC and aren't in this list.
- **Late** lists each step that came too late, with its last moment. A status is good again as soon as the work is done, so only this list shows it.
- **Second person** lists who decided together and who decided alone. The next section explains it.
- **Not established** lists what the check can't show. A signature proves who sent a fact and that nobody changed it later. It doesn't prove that the company's collector saw the real system. To test a fact, look at the same thing yourself. For each check, `index.html` says how. The text comes from the packaged catalog and never from the source, and parts in angle brackets need a value.

Statuses describe the moment shown at the top of the report. For an audit period, the report also counts the days on which each control worked or failed. Add `--json` to get the report for another program.

## Decisions that need two people

One person at the company may make protection stronger. Making it weaker, or changing what it's measured by, takes two: one proposes, and another confirms. [Roles and rights](roles.md) has the full list. The company runs the server and has its signing key, so the check can prove only a part of this.

### What makes a package not valid

- One person alone made a change that needs two.
- Somebody confirmed a change without the right to do it at that moment.
- Somebody confirmed their own work, although the ledger shows another approver at work during the 30 days before.
- The same account confirmed its own proposal under another name.
- A source was removed from the audit while it could still answer.
- A proposal showed an account that its source had never read. This needs a package with all answers of the source.
- An account has another name than the one that the collector signed.
- The numbers of the incidents have a gap, or a confirmed list has other numbers than the ledger.
- A file or text is missing, and no entry says that it was erased. Or it was erased, and the package still has it.
- The server deleted something before its time was over.
- An access review leaves out an account that a source had listed.
- Somebody decided about an own account although another person could have done it.

### Questions for the company

| Line in the report | What can be behind it |
| --- | --- |
| Somebody could confirm only for a short time | The role was given for one decision |
| Somebody got the role after the proposal | The company looked for a person who says yes |
| One person refused, another confirmed | The same |
| Several accounts have one name | One person uses two accounts |
| An auditor had another role before | An audit of their own work |
| Most confirmations came within a minute | Nobody read them, or a program wrote them |
| A source waits, or was removed, with failures | The failures don't count |
| The second person didn't see an account | The proposal was incomplete |
| A source doesn't read everything | Nobody sees what is in the missing list, such as people who left |
| One person moved assets by a wider rule | The assets now get less attention |
| A closed account opened again | The company said earlier that its closing means nothing |
| The directories show one person, the company several | A wrong record, or an attempt to hide an account |
| No directory knows a person | A freelancer, or an account that somebody gave to an invented person |
| Whoever answers for a shared account left | The person can still know the password |
| A kind of data had another name before | Harmless data can look like customer data |
| A lower importance has no effect now | The system matters more than on the day of the decision |
| The company stopped working by a framework | Its requirements would show failures |
| A report is no incident, although it was one before | Fewer incidents look better |
| Somebody was told in time, but the ledger learned it after the deadline | The time was written down later |
| Nobody confirmed some days of the audit period | Something happened on these days |
| Somebody asked to erase a file or text | It showed something. The reason is in the report, or was erased too |
| An access review kept all accounts, or many with the same reason | Nobody looked at them one by one |
| Somebody decided about an account with the same name | One person uses two accounts |
| A source of accounts was removed shortly before a review | Its accounts should not be in the list |
| A plan for a high risk is done, but the controls don't show it | The plan is done only on paper |

An honest company can have each of these lines. A small one often has several.

### People who left

The ledger is permanent, so it has numbers instead of names. A separate file has the names, and the check compares them with digests that the collectors signed. The report shows a name next to an account that needs a look, and instead of the number of an owner or reviewer. It takes the name from a sign-in or from an account of the person. A number stays when the package has no name for the person, or when the person was erased. "Erased or never sent" means that the package has no name for the account. Ask the company who it is.

One person at the company may say whose account it is when it belonged to nobody. The report lists these accounts and who said it. Ask a few of the people whether the account is really theirs. The name `XGRC` stands for the server itself. It adds an account when a recorded person signs in with it.

### What nobody can see in a package

- **Somebody who left without anybody noticing.** XGRC learns it when a directory closes an account or the company marks it. Compare a few people who left with the payroll.
- **A laptop that the device management tool doesn't know.** Compare the list with what the company bought. The report counts private computers that the
  collector left out, so ask about a high number.
- **An account in a service without a collector.** Ask which services the company uses. An access review only has a file or a link for them.
- **An incident that nobody reported.** The list has only what somebody wrote down. Compare it with support requests, outages, and messages from cloud providers.
- **Wrong times in an incident.** The company writes them itself. The ledger proves only when it wrote them.
- **An invented confirmation.** The server writes the name of the second person and signs it. A company that controls the server can write any name. Ask some of the people who confirmed, without the others.
- **One person with two accounts under different names.** The check compares accounts and names. Compare the approvers with the company's list of employees.
- **A role that was given and taken back between two sign-ins.** The server records roles at a sign-in. The log of the identity provider has every change.
- **An approver who signed in and did nothing.** The ledger shows only people who got a role or recorded something. Then somebody could have confirmed their own work too early.
- **An account outside the sources.** The report lists what each source reads. Compare it with the bill of the cloud provider.
- **Another ledger.** A company could keep two and show you the better one. External timestamps limit this: a ledger that was invented later has late timestamps. Compare it with the package of an earlier audit: the same entry must have the same `hash` in both.
- **An agreement to hide something.** The package shows only that both people confirmed it. Both names stay in the ledger.
