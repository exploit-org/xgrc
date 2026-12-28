# Risks

Use this page to rate a risk and to decide what to do about it.

Start with the common risks: the home page offers **Add 10 usual risks** in one click. They have no rating, because
likelihood and cost differ for each company. They prove nothing until somebody rates them. You can also use another
template or describe your own risk.

## The method

The method has the words and limits that the company uses for all risks. Open **Risks > Method**. A default applies until the
company records its own, and the control `governance.risk-method` isn't proven until then.

| Part | Default |
| --- | --- |
| Likelihood | Unlikely, Possible, Likely |
| Impact | Minor, Serious, Catastrophic |
| Risk levels | Low, Medium, High, with a matrix that gives the level for each pair |
| Risk limit | Medium. A higher risk needs a decision |
| Risk decider | The owner of the area Decisions |

The method also has the [classes of data and the importance of systems](systems.md) and the
[days to repair a finding](findings.md#due-dates). An approver confirms each change, except shorter times to repair.

A new method doesn't change old ratings. Each risk remembers the method that it was rated with.

## Rate a risk

Rate it twice: without controls (inherent risk) and with controls (residual risk). Choose the systems that it threatens. Without
any, it threatens the whole company.

You don't have to decide about a risk within the limit. For a higher one, choose:

| Treatment | What it needs |
| --- | --- |
| Mitigate | At least one key control and a due date |
| Accept | A reason and an end date. The level stays the same |
| Transfer | The insurer, vendor, or other party that pays for the loss |
| Avoid | What the company stops or doesn't start, and a due date |

Due dates and end dates are at most one year ahead. When a due date passes and the plan isn't done, the control
`governance.risk-plan` is broken.

Only the risk decider accepts a risk over the limit. The employee role is enough for this person. If the same person
also rated the risk, XGRC asks for a reason, and the auditor sees it.

## Proof for the lower level

A finished plan doesn't lower a risk. Only working **key controls** do. A key control is one without which the risk doesn't get
smaller. XGRC shows the residual risk only while both of these are true:

- On the systems of the risk, each key control works or has nothing to check.
- At least one of them works and looks at reality.

Otherwise, the inherent risk stays. When a key control breaks later, the risk is high again. Other controls are shown, but they
don't change the level.

A problem in another system doesn't count. A problem in the cloud account counts for every risk, because all systems depend on it.

| Controls about | Look at reality |
| --- | --- |
| Settings that a collector reads | Yes |
| Tasks that people did | Yes |
| Vendors | Yes |
| Policies | No |
| The method, and the lists of risks, systems, and assets | No |

The templates for a breach at a vendor, the loss of a vendor, and payment fraud have no key control, because a training or a contract
is only a promise. Add your own key control, accept the risk, or transfer it.

## Estimate a loss in money

This is optional. Use it for a risk over the limit, to compare the price of a protection with the loss that it prevents.

Give three values for each number: minimum, most likely, and maximum. Choose them so that you're 90% sure that the number is
between the first and the last. Also write where the numbers come from, even if they are a guess.

| | Common name | Minimum | Most likely | Maximum |
| --- | --- | --- | --- | --- |
| Loss per event | SLE | $5,000 | $20,000 | $120,000 |
| Events per year | ARO | 0.02 | 0.1 | 0.3 |
| **Loss per year, calculated** | ALE | **$240** | **$2,000** | **$16,000** |

The example is a lost laptop with customer data. The most likely loss is a product. For the other two, XGRC combines the distances,
because both numbers are rarely extreme in the same year:

```text
likely = 20000 * 0.1 = 2000
high   = 2000 * exp(sqrt(ln(120000 / 20000)^2 + ln(0.3 / 0.1)^2)) = 16361
low    = 2000 / exp(sqrt(ln(20000 / 5000)^2 + ln(0.1 / 0.02)^2)) = 239
```

Results are rounded to two digits. The average is $4,400 a year. It's higher than the most likely value, because a rare and
expensive event weighs more than a cheap one. The full formula is in the class `MoneyCalculator`. It has no random numbers, so an
auditor can repeat it in a spreadsheet.

Then estimate the same risk with the protection. With encrypted laptops, one event costs $1,000, $4,000, or $20,000, and the average
is $780 a year. The protection saves about $3,600 a year. At a price of $1,200 a year, it costs less than it saves. At $5,000, it
costs more.

The lower loss counts only while the key controls work, like the lower level.
