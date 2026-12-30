# People and accounts

Use this page to match accounts with people, and to find those who left and can still get in.

XGRC learns who works for the company from the systems that people sign in with, so nobody keeps a list by hand.
**When a person left and one of their accounts is still open, you see it.** Joining accounts never hides such an
account.

## Connect the sources of accounts

Connect Keycloak, Microsoft Entra, Google Workspace, or AWS IAM Identity Center as a
[company directory](../deploy/directory/README.md). You can connect several. Accounts in GitHub, GitLab, AWS IAM, Oracle Cloud, and [your own applications](applications.md#people) come from their own
collectors.

| What XGRC learns about an account | Why |
| --- | --- |
| Open, closed, or deleted | To find people who left and still have access |
| Person, guest, or program | A program doesn't need a second factor |
| Second factor | To check the sign-in |
| Administrator | To show who can do everything |
| Last sign-in | To notice forgotten accounts |

What a source doesn't tell stays unknown, and unknown never counts as good. AWS doesn't tell the second factor of
people in IAM Identity Center.

## Whose account is it?

| What is equal | What XGRC does |
| --- | --- |
| One system stores the exact number of the account in another one | Joins them |
| The same work address or the same name on GitHub | Suggests it, and a person decides |
| A similar name | Nothing |

An account without a person stays under **People > Accounts** until somebody answers. If a program or several people use
the account, choose somebody who answers for it. When this person leaves, the account comes back to the list.

Joining accounts gives nobody a right in XGRC. The auditor sees who joined them.

## When somebody leaves

Each of these counts as leaving:

- The lead records it in XGRC. This also ends the [access to XGRC](roles.md#when-somebody-leaves).
- An account of the person is closed in at least one company directory.

If another account of this person is open, the control `access.leavers` is broken and names what to close. Close the
account at its provider. The control works again after the next reading.

Sometimes an account is closed and the person still works here, such as after a move to another directory. Then the lead
says so, and an approver confirms it. This covers only the accounts that are closed now. When another one is closed, XGRC asks
again.

If a directory couldn't be read to its end, the status is unknown.

## Laptops

Connect Fleet, Microsoft Intune, or Jamf Pro as a [source of laptops](../deploy/devices/README.md). XGRC then lists the
laptops under **Assets > Laptops** by itself. Without such a tool, record each laptop there, with the person, the serial
number, and the date.

| Control | Broken while |
| --- | --- |
| `governance.computer-returns` | Somebody who left still has a laptop |
| `governance.returned-computers` | A laptop came back and nobody has wiped it |
| `governance.computer-holders` | A laptop in the tool belongs to nobody |
| `devices.disk-encryption` | The disk of a laptop isn't encrypted |
| `devices.screen-lock` | The screen of a laptop doesn't lock by itself |
| `devices.os-version` | A laptop has a version of the system that you don't allow |
| `devices.contact` | A laptop had no contact with the tool for 30 days |

The last four and `governance.computer-holders` need a tool. If yours can't tell something, such as whether the screen locks,
the status is unknown and never counts as good.

### Whose laptop is it?

- **The address in the tool decides.** XGRC looks for a person with an account that has this address. If nobody has it, the
  laptop is on the list of open work until somebody says who has it.
- **The serial number joins a record with the tool.** So you never record a laptop twice. If a laptop has no serial number, change
  its user in the tool.
- **If your record and the tool name different people,** both have to work here. Otherwise, the laptop counts as not returned.

When somebody leaves, their laptops appear under **Work**. Select **It is back** when you have the laptop, and record later that
it was wiped. Another person can get it only after that. Give the laptop to the new person in your tool too. The old name counts
again when the laptop has contact with the tool on a later day than its return or wiping.

If your directory has deleted the account of somebody who left, XGRC no longer knows whose address the tool shows. The return is
then unknown until somebody says who has the laptop.

XGRC changes nothing in the tool and can't lock or wipe a laptop.

## Access reviews

In an access review, somebody looks at every account that the sources report and decides whether it stays. The lead starts it
under **People > Access reviews**. XGRC suggests a reviewer for each place, usually the owner of the system.

- **The list is fixed at the start.** A review starts only when every source of accounts has a complete list from the last
  two days. The verifier builds the same list again.
- **Some accounts come first.** These are accounts of people who left or of nobody, administrators, and accounts that are
  new since the last review or had no sign-in for 90 days. Keeping one of them needs a reason.
- **Nobody decides about their own account,** also not through a second one.
- **An account to remove has to be gone in seven days.** Close it at its provider, and the next reading shows it. After that,
  the control is broken.
- **Systems without a source.** Add the list of users as a file and record the result. The audit report lists the systems that
  the review leaves out.

One review is open at a time, and nobody can cancel it. It is due within 92 days. Closing it completes the task for the access
review.

XGRC knows accounts and administrators. It doesn't know each single right, such as access to one folder. Check those in the
system itself.

## What XGRC can't notice

- **Somebody who left, when no account was closed and nobody recorded it.**
- **The time before the first reading.** Providers delete old accounts and logs quickly.
- **An account that was created and deleted between two readings.**
- **Accounts in services without a collector.**

How names are stored and deleted is on the page [Files and personal data](personal-data.md).
