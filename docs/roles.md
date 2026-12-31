# Roles and rights

Use this page to decide who gets which role, and to see what each person can do and see. The
server enforces these rules, and `xgrc verify` checks the ones about two people again.

**The main rule.** One person can make protection stronger, and it takes effect at once. A change
that makes it weaker, or that changes what it is measured by, needs an approver. Until then, the earlier
and stricter state applies.

## Roles

A role is a group in your identity provider. XGRC shows roles and doesn't change them. See
[Give people access](installation.md#give-people-access) for the names of the groups.

| Role | What it does | Usually |
| --- | --- | --- |
| Administrator | Connects and revokes sources | An engineer |
| Lead | Runs the work: systems, risks, policies, tasks, and the audit. The interface says "Security lead" | The person responsible for security |
| Approver | Approves or rejects what others propose | A director |
| Auditor | Reads everything except drafts until a date. Can only record the result of the internal audit | An internal or external auditor |
| Employee | Reads policies and works on their own items | Everybody |

One person can have several roles, with two limits:

- **An auditor has no other working role.** Nobody audits their own work. If somebody has both, XGRC
  ignores the auditor role and says so.
- **Security and Decisions belong to different people.** So even the smallest company needs a second
  person.

| Company | A way to share the roles |
| --- | --- |
| 1 person | This person has everything except the area Decisions. A partner or consultant owns it. Somebody from outside does the internal audit |
| 5 people | An engineer is administrator and lead. The director approves. Somebody from outside does the internal audit |
| 100 people | Different people have the roles. Give at least two people the approver role, so that holidays don't stop anything |

## Duties without a role

These come from XGRC and not from a group. The employee role is enough for each of them.

- **Owner.** Somebody who agreed to look after a system, risk, policy, vendor, or task. They get rights to
  exactly this item. For a system, that includes its assets and findings.
- **Operator of a system.** Works for the owner: sees the system and its findings, and marks them as
  fixed. Exceptions and the assets of the system stay with the owner and the lead.
- **Owner of an area.** Answers for everything in the area that has no owner of its own.
- **Risk decider.** Accepts risks over the limit. The [method](risks.md#the-method) names this
  person. While it names nobody, it's the owner of Decisions.

## Areas

Everything belongs to one of five areas, and each area has one owner.

| Area | What belongs to it | Extra rights of its owner |
| --- | --- | --- |
| Technology | Systems, assets, code, backups, closing accounts | See people who left and still have open accounts |
| People | Joining and leaving, accounts, laptops, training | Say whose account it is. Record that a laptop came back or was wiped |
| Contracts and money | Vendors, contracts, laws | See all vendors. Add their documents and the yearly review |
| Security | Risks, policies, incidents | Create policy drafts from templates, fill in their blanks, and add the usual risks |
| Decisions | The last word about policies, exceptions, and high risks | See what others have open |

The lead chooses the owners once, after the first source is connected. This start also gives every usual
task a date and writes a draft of every usual policy. What already exists stays as it is.

The first match in this list answers for something:

1. Its own owner, once that person has accepted
2. For a finding, the owner or the operator of the system
3. The owner of the area
4. The lead

An area belongs to its owner at once. Home names new areas in one line until the owner has opened
**People** > **Owners**. Whoever doesn't want an area gives it back there with **Not mine** and a reason.
Then the lead chooses somebody else.

An area doesn't give a role. The owner of Security needs the lead role, and the owner of Decisions needs the
approver role. When the role is missing, the administrator sees which group to change.

### Change the owner of Decisions

Nobody has to approve the first owner, or that the owner gives the area back. After that, an approver has to
confirm the new owner. It can't be the person who asked, also not with a reason. It can be the new
owner, who accepts this way. The approver sees the name and the address. When the entry of this person changes
before the answer, the proposal is void.

If the owner has never signed in, an approver also confirms each account that this person gets. Whoever
signs in with it would decide.

While nobody owns Decisions, an approver who didn't rate a high risk can decide about it. When the decider
has left, nobody can, until there is another one.

## Who does what

"Owner" is the own owner, or the owner of the area when there is none.

| Action | Who | Who approves |
| --- | --- | --- |
| **Areas** | | |
| Choose or hand over the owner of an area | Lead or the present owner | Nobody |
| Choose another owner for Decisions | Lead or the present owner | Approver |
| Give an area back | Its owner | Nobody |
| **Sources** | | |
| Connect a source | Administrator | Approver, who sees what it reads |
| Revoke a source, such as after a leaked key | Administrator | Nobody |
| Remove a revoked source from the audit | Administrator | Approver |
| Approve or reject the [rules of an application](../deploy/app/README.md#the-rules-need-an-approver) | Approver | Nobody |
| **Systems and assets** | | |
| Add a system and answer how important it is | Lead | Its owner, by accepting it. An approver, when the owner gave the answers |
| Add assets to a system | Lead or owner | Nobody |
| Raise the importance, or bring a system into the audit | Lead | Nobody |
| Lower the importance, retire a system, or leave it out of the audit | Lead | Approver |
| Retire an asset, or move it to a less strict system | Lead | Approver |
| Set recovery targets or make them stricter | Lead | Nobody |
| Make recovery targets looser or remove the answers | Lead | Approver |
| Add a kind of data | Lead | Nobody |
| Lower the class of data, say that it isn't personal, or remove a kind that is used | Lead | Approver |
| Choose the owner of data, a control, or an asset, or the operator of a system | Lead | Nobody |
| **Vendors** | | |
| Add a vendor | Lead | Nobody |
| Add documents and the yearly review | Lead or owner | Nobody |
| Lower the importance, say that it doesn't get personal data, or end the work with it | Lead | Approver |
| **Findings and controls** | | |
| Mark a finding as fixed | Owner or operator. The lead only when there is none | The next reading of the source |
| Ask for more time | Lead or owner | Approver |
| Say that a control doesn't apply, or attest it manually | Lead | Approver |
| End an exception early | Lead | Nobody |
| **Risks** | | |
| Add and rate a risk | Lead | Nobody |
| Add the usual risks without a rating | Lead or the owner of Security | Nobody |
| Accept a risk over the limit | Risk decider | Nobody |
| Lower the rating of such a risk, close it, move or remove its date, or say that its plan is done | Lead | Risk decider. An approver, when the decider proposed it |
| **Policies** | | |
| Write or change a policy | Lead | Approver, who has 30 seconds to stop it |
| Create drafts from templates and fill in blanks | Lead or the owner of Security | Approver |
| Extend a policy without changes, or retire it | Lead | Approver |
| Confirm that they read a policy | Everybody for themselves | Nobody |
| **Tasks** | | |
| Schedule the usual tasks | Lead, and the owner of an area for this area | Nobody |
| Add a task, or do it more often or sooner | Lead | Nobody |
| Do a task less often or later, or stop it | Lead | Approver |
| Record the result | Whoever does the task. The lead only when there is no owner | Nobody |
| Do the internal audit | Auditor | Nobody |
| **Incidents** | | |
| Report an incident and add a file | Everybody | Nobody |
| Decide whether it is an incident, and how severe | Lead | Approver, for some reports. See [Incidents](incidents.md#assess) |
| Record times, cause, and improvements, and who was told | Incident lead or lead | Nobody |
| Lower the severity, remove a system, start a deadline later, or tell nobody | Incident lead or lead | Approver |
| Close | Incident lead or lead | Approver, when the level says so. By default only for High |
| Open again | Incident lead or lead | Nobody |
| Confirm the list of incidents for a period | Lead | Nobody |
| **Files and names** | | |
| Keep content longer, or put it on hold | Lead | Nobody |
| Keep content for less time, end a hold, or delete a file or text on request | Lead | Approver |
| Delete the name of somebody who left | Lead | Approver |
| Confirm the date of the server, so that it deletes old content again | Lead | Nobody |
| **Rules of the company** | | |
| Change the method. After the first one, shorter times to repair don't need an approver | Lead | Approver |
| Add a notification duty or make it shorter | Lead | Nobody |
| Remove a notification duty, make it longer, or remove a severity level | Lead | Approver |
| Start to use a framework with its present scope | Lead | Nobody |
| Stop using a framework, or change its scope or period | Lead | Approver |
| Add, turn off, or change a link that a requirement needs, also from a suggestion | Lead | Approver |
| Add, turn off, or change a link that only helps, or suggest a link as a draft | Lead | Nobody |
| Send several suggested links at once | Lead | Approver, when a requirement needs one of them |
| Approve the statement of applicability | Approver | Nobody |
| Give an auditor access until a date | Lead | Nobody |
| Let people [work through an AI](ai.md), or end it | Administrator | Nobody |
| **People and accounts** | | |
| Add a person, or record that somebody left, but not themselves | Lead | Nobody |
| Say that somebody is back, or still works here with a closed account | Lead | Approver |
| Say that two entries are one person | Lead | Approver, when the entry has accounts |
| Say whose account it is, when it belonged to nobody | Lead or the owner of People | Nobody |
| Take an account away from a person, or say that a program or several people use it | Lead or the owner of People | Approver |
| Hand an item to somebody else | Lead or owner | The new owner |
| Record that a laptop came back or was wiped, also when only a device management tool knows it | Lead or the owner of People | Nobody |
| Add a laptop or change its details | Lead | Nobody |
| **Access reviews** | | |
| Start and close a review, and choose the reviewers | Lead | Nobody |
| Keep or remove an account | Reviewer or lead, but never for an own account | Nobody |
| Decide about an account of the reviewer | Lead or approver | Nobody |

### What needs a second person

Everything in the table with an approver. Each of these changes needs a reason, except a new source. The
approver sees the reason.

You can approve your own proposal with a reason, but only when no other approver has signed in for 30 days.
An approver who left still counts for that time. Otherwise, a lead could record the leaving to get around the
second person. The risk decider can never approve alone what they proposed about a high risk. The auditor sees
these approvals in a list of their own.

The rules of an application need only one person. The application is the first side, because it brings the rules, and it
can never approve them. It has to be an approver, because other rules change what everything is measured by. This is
the only way in which rules from a collector begin to count.

An approver sees the state before, the state after, and the reason. Repairs, usual risks, and stronger
protection never wait.

### Work through an AI

An AI has the rights of the person who uses it, and no others. Each action in the table that is a personal statement stays on the screen, such as an approval or an accepted risk. [Work through an AI](ai.md#what-stays-with-you) has the full list.

## Who sees what

| | Administrator | Lead | Approver | Auditor | Employee |
| --- | --- | --- | --- | --- | --- |
| Policies in effect | Yes | Yes | Yes | Yes | Yes |
| Own systems, findings, and tasks | Yes | Yes | Yes | Yes | Yes |
| Owners of the areas | Yes | Yes | Yes | Yes | Yes |
| Sources and their state | Yes | Yes | Yes | Yes | No |
| All systems, findings, risks, and vendors | No | Yes | Yes | Yes | No |
| Requirements and the audit package | No | Yes | Yes | Yes | No |
| All incidents | No | Yes | Yes | Yes | No |
| Incidents that they reported, that they lead, or that affect their system | Yes | Yes | Yes | Yes | Yes |
| People with second factor and accounts | No | Yes | Yes | Yes | No |
| State of an area | Own | Yes | Yes | Yes | Own |
| Drafts of policies | No | Yes | Yes | No | No |
| Changes of roles, and self-approved changes | No | Yes | Yes | Yes | No |

Everybody else sees only the names of colleagues, so that they can hand something over. An address is
visible only when two people have the same name. Whoever only reported an incident sees the own report and
how it ended.

## When somebody leaves

When the lead records that somebody left, XGRC closes for this person at once. A role or a
sign-in that still works doesn't change that. They read only that their access has ended, and whom to ask. Their areas, systems,
and reviews go to the next one in the [list of who answers](#areas).

A directory alone closes nothing, because one wrong reading must not lock out a company. Nobody can record
their own leaving, so somebody who can correct it always remains.

## Limits

- **An administrator of the identity provider who gives themselves a role.** XGRC records each change at the
  next sign-in, and the approver and the auditor see it.
- **An agreement between two people.** Both names are in the signed ledger.
- **Somebody who controls the server.** See [Security model](security.md#the-server).
