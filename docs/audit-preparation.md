# Audit preparation

Use this page to choose what is audited and to give the auditor access and evidence.

## Choose the scope

Open **Frameworks**. Each framework has a tab **Scope**.

- **Frameworks in use.** Use the ones that your company works by. The others have no results and count nowhere.
- **Audit period.** Set the first and the last day.
- **Optional categories.** Security is always part of SOC 2. Choose the others only when you want them audited. Privacy and processing integrity have almost no
  controls in XGRC.
- **Requirements that don't apply.** Exclude one with a reason, such as "The company has no office." The auditor reads it, so describe the facts of your
  company. You can exclude measures of Annex A of ISO 27001, but not clauses 4 to 10. The checks of an excluded requirement keep running.
- **Systems.** Exclude a [system](systems.md#leave-a-system-out-of-the-audit) that isn't part of the audit.

The company profile has a few questions, such as whether you have an office. "No" suggests what to exclude, and drafts the reason. Read it before you confirm.

An approver confirms each change of the scope.

## Requirements and controls

A control is linked to a requirement in one of two ways:

- **Required.** An auditor expects exactly this. When the control fails, the requirement fails.
- **Supporting.** The control helps. When it fails, the requirement can still be proven.

Some requirements have no required control. XGRC then says that nothing proves them, and you show the auditor your own proof.

### Change the links

XGRC comes with ready links between controls and requirements. You can change them on the page of a requirement:

- **Link another control.** Your link stands next to the ready ones, and a new version of XGRC can still improve the ready ones. You can also do this on the page of a control.
- **Turn off a ready link**, and on again.
- **Save a draft** when you aren't sure yet. A draft doesn't change a status.

Each change needs a reason, and the auditor sees it. When you change a required link, a second person confirms it. For a supporting link, one person is enough.

### Link suggested requirements

A control from [your own application](applications.md) or from your own catalog file belongs to no requirement at first. Many controls have codes of NIST SP 800-53, and so have the requirements of ISO 27001 and SOC 2. The page of a control lists the requirements with the same codes under **Suggested requirements**, and says which ones are linked already.

1. Read each requirement, and mark the ones that fit as required or supporting.
2. Give one reason for all of them, and select **Link**.

These are only suggestions. A code is a broad category, so some don't fit, and others are missing. They count only after you link them. If one of them is required, a second person confirms all of them together. The auditor sees that the links began as a suggestion of NIST SP 800-53.

XGRC doesn't suggest a requirement that's out of scope, or one whose link you turned off or removed.

When a control no longer exists, its link stays. The requirement then shows that this proof is gone, and its other links still count.

XGRC doesn't count "ready" requirements. A working control doesn't show that a whole requirement is met. The auditor judges that.

The requirements in XGRC are summaries, because the texts of ISO and AICPA are under copyright. Nobody has compared the summaries with a purchased
copy yet.

## Statement of applicability

ISO 27001 asks for a table that says for each measure whether it applies, and why. XGRC makes it from your scope, the links, and your risks. An approver reads
it and approves it. When a later decision changes the table, the control `governance.applicability` is broken until somebody approves it again.

## Invite the auditor

1. In your identity provider, create a guest and give this account only the group `xgrc-auditor`.
2. Let the auditor sign in once. They see that nobody has granted access yet.
3. Open **People > Access** and select **Grant access** with an end date, at most one year ahead.

The auditor can read everything except drafts, and can download the package. The internal audit works in the same way, and the auditor records it as the task of
the [independent review](tasks.md#do-several-tasks-in-one-meeting).

## Send the audit package

1. Open the tab **Audit package** of a framework, and choose the first day of the evidence. One package has all frameworks in use.
2. Select **Download**.
3. Give the auditor the key IDs from this page through another channel, such as a call. With them, the auditor sees that the package is yours.
4. Send the auditor the page [Check an audit package](audit.md).

The package has names, files, and your open findings, so send it only encrypted.
