# Connect your own application

Use this page if XGRC should check an application that you develop. A CRM is one example, and a product that you sell is another. The application lists what it has, together with the rules for it. XGRC applies these rules and shows people what to repair. The application never says itself that something is fine.

You add two addresses to the application. You don't change XGRC or its collector.

| Address | Answer | When it changes |
| --- | --- | --- |
| `<base>/controls` | The kinds of things that exist, and the rules for them | With a new version of the application, so put it into the release as a static file |
| `<base>/assets` | The things that exist now | With each read |

Choose the start of the address yourself, such as `https://crm.example.com/v1/xgrc`. Both addresses answer `GET` without parameters, with status 200, and directly, because the collector doesn't follow a redirect. The answer has to begin within 30 seconds.

A separate program, the [application collector](../deploy/app/README.md), reads both addresses. It signs the answers for XGRC and sends them.

A person at the company [reads your rules](../deploy/app/README.md#the-rules-need-an-approver) before they count, and again each time they change. So a release without changes in `controls` needs nobody. Leave out texts that change by themselves, such as a build date.

## The rules

`controls` is an ordinary [catalog file](catalog.md) in YAML or JSON. This is a complete example for a CRM:

```yaml
format: 1
sources:
  - { kind: crm, name: Customer CRM }
facts:
  - id: crm.exports
    title: Exports of customer data from the CRM
    asset: { type: file_store, by: item, names: [name], owner: owner }
    attributes:
      export: identity
      name: string
      owner: string
      shared: boolean
      endsAt: timestamp
    recheck:
      - name: Console
        kind: steps
        text: |
          In the CRM, open Data and then Exports
          Compare the names and the dates with this list
  - id: crm.people
    title: People who work in the CRM
    accounts: true
    asset: { type: other, by: scope }
    attributes: { kind: string, state: string, administrator: string, secondFactor: string, createdAt: string, lastSignInAt: string, linkIssuer: string, linkId: string, profileDigest: string }
    recheck:
      - { name: Console, kind: steps, text: "In the CRM, open Settings and then People" }
  # Customers are ordinary things, not accounts. Nobody looks for them in the directory of the company.
  - id: crm.customer-admins
    title: Administrators on the side of the customers
    asset: { type: other, by: scope }
    attributes:
      customer: string
      secondFactor: boolean
    recheck:
      - { name: Console, kind: steps, text: "In the CRM, open a customer and then Administrators" }
controls:
  - id: crm.customer-admins-protected
    area: Access
    owner: technology
    title: Administrators of customers have a second factor
    objective: "An administrator of a customer sees all data of this customer. A stolen password alone must not be enough."
    nist: [IA-2]
    checks:
      - id: crm.customer-admins-protected
        title: Every administrator of a customer has a second factor
        label: MFA for customer administrators
        action: Require a second factor
        why: A stolen password opens all data of this customer.
        severity: high
        fixes:
          - name: Steps
            kind: steps
            text: |
              In the CRM, require a second factor for the administrator ${item}
              Tell the customer before the next sign-in
        placeholders: { item: number of the administrator }
        fact: crm.customer-admins
        expression: secondFactor
        maxAge: P2D
        whenEmpty: nothing
        remediation: Require a second factor for this administrator.
        examples:
          proven: { customer: "c-17", secondFactor: true }
          broken: { customer: "c-17", secondFactor: false }

  - id: crm.exports-deleted
    area: Data
    owner: technology
    title: Exports of customer data are deleted in time
    objective: "An export is a copy of the customer base outside of the CRM. The rights of the CRM no longer protect it, so it has to disappear on its date."
    nist: [SI-12]
    checks:
      - id: crm.exports-deleted
        title: No export of customer data is past its date
        label: Old exports deleted
        action: Delete the export
        why: Whoever finds an old export has the customer base.
        severity: high
        fixes:
          - name: Steps
            kind: steps
            text: |
              In the CRM, open the export ${item} and delete it
              Ask its owner whether copies exist elsewhere
        placeholders: { item: name of the export }
        fact: crm.exports
        expression: endsAt > observedAt
        maxAge: P2D
        whenEmpty: nothing
        remediation: Delete the export and its copies.
        examples:
          proven: { export: "crm:main/q4", name: q4, owner: sales, shared: false, endsAt: "2027-01-31T00:00:00Z" }
          broken: { export: "crm:main/q3", name: q3, owner: sales, shared: false, endsAt: "2026-10-31T00:00:00Z" }
```

- **Choose a short name for the application**, such as `crm`. All IDs in the file begin with this name and a dot. The names that XGRC uses itself are taken, such as `aws`, `directory`, and `access`.
- **The file describes only this application.** It can have `format`, `sources`, `facts`, and `controls`. In `sources`, it gives the application a `name` for people, and a `vendor` if somebody else makes it.
- **A control says which things it's about**, with `fact` and maybe `appliesTo`. The things themselves have no list of controls, because the application could forget one at its weakest thing.
- **Say in `objective` why it's dangerous**, in plain words. Somebody at the company links your controls to requirements of ISO 27001 or SOC 2 by this text. Leave out the frameworks.
- **Give a control one to three codes of NIST SP 800-53 in `nist`**, such as `IA-2` for sign-in. They are categories and no framework. XGRC [suggests requirements](catalog.md#codes-of-nist-sp-800-53) by them, and the company decides. A code that doesn't exist is refused.
- **Each rule has `fixes`**, the ways to repair it. **Each fact has `recheck`**, the way to look at the same thing without XGRC. XGRC shows these texts and never runs them.
- **A rule compares values.** Regular expressions with `matches` aren't allowed, because a short one can use up the memory of a machine. A fact can't have an `alias` or `restorePoints`.
- **After release, don't change the attributes of a fact.** Give the new set another ID. The approver then sees which parts end with the old list, so send all of them again in the new one. If you change the attributes anyway, each part is unknown until its next answer.
- **Every text is what it looks like.** The file can't have invisible characters or ones that turn the direction of a text. A command in `fixes` or `recheck` has only plain letters, digits, and signs, without a long gap in a line. Otherwise somebody could approve and paste something else than they see.
- **A rule is what it looks like.** Write `expression` and `appliesTo` in one line, with plain letters and without a comment.
- **The file names nobody.** XGRC can never delete it, so a file with an email address or a phone number is refused. An attribute with text can't be called `email`, `phone`, `userName`, `displayName`, or similar. Write the name of a team. Commands can have a sign-in such as `root@crm.example.com`.
- **An identity begins with the name of the application and a colon**, such as `crm:q4`. XGRC refuses a list with another one, because it could mean a thing of another system.
- **The name isn't taken.** `GitHub` or `AWS` as the `name` of your application is refused.

The file has these limits:

| Part | Limit |
| --- | --- |
| File | 128 KiB |
| Facts | 50 |
| Checks | 100 |
| `maxAge` | 1,000 days |
| Titles, labels, and actions | One line with 120 characters |
| `objective`, `remediation` | 1,000 characters |
| `why` | One sentence with up to 100 characters. It begins with a capital letter and ends with a full stop |
| `expression`, `appliesTo` | One line with 1,000 plain characters and no comment. Texts and lists can't be joined with `+` |

[Add a check](catalog.md#add-a-check) explains every field.

## The things

`assets` answers with JSON. This answer fits the rules in the example:

```json
{
  "assets": [
    {
      "fact": "crm.exports",
      "scope": "main",
      "completeness": { "complete": true, "pages": 1 },
      "items": [
        { "id": "q4", "attributes": { "export": "crm:main/q4", "name": "q4", "owner": "sales", "shared": false, "endsAt": "2099-01-31T00:00:00Z" } },
        { "id": "q3", "attributes": { "export": "crm:main/q3", "name": "q3", "owner": "sales", "shared": true, "endsAt": "2026-10-31T00:00:00Z" } }
      ]
    },
    {
      "fact": "crm.people",
      "scope": "main",
      "completeness": { "complete": true, "pages": 1 },
      "items": [
        { "id": "1077", "attributes": { "kind": "person", "state": "active", "administrator": "yes", "secondFactor": "unknown", "createdAt": "", "lastSignInAt": "2026-11-02T16:40:00Z", "linkIssuer": "https://sso.example.com/realms/staff", "linkId": "a90b77e1" } }
      ]
    },
    {
      "fact": "crm.customer-admins",
      "scope": "main",
      "completeness": { "complete": true, "pages": 1 },
      "items": [
        { "id": "c-17/4", "attributes": { "customer": "c-17", "secondFactor": true } }
      ]
    }
  ]
}
```

| Field | Value |
| --- | --- |
| `fact` | The ID of a fact in your rules. Each fact needs a list, also when it's empty |
| `scope` | The part of the application, without a slash. Use `main` |
| `completeness` | `complete` says whether this is the whole list. `pages` is the number of reads that you needed for it, usually 1. For a list that isn't complete, add a `reason`, which is a short code such as `DATABASE_TIMEOUT` |
| `items` | The things. Each has a permanent `id` and exactly the attributes of the fact |

Each attribute has the type from your rules:

| Type | Value in the answer |
| --- | --- |
| `string` | A text in quotation marks |
| `boolean` | `true` or `false`, without quotation marks |
| `integer` | A whole number, without quotation marks |
| `timestamp` | A time in quotation marks, such as `"2026-12-01T00:00:00Z"` |
| `identity` | A text that begins with the short name of the application and a colon, such as `"crm:main/q4"` |

- **Say so when a list isn't complete.** XGRC then shows the status as unknown. If something is missing from a "complete" list, nobody notices the problem.
- **Send important things one by one, and masses as a group.** For a million payments, list each kind of payment with the number that nobody approved.
- **An `identity` names one thing in the world.** It begins with the name of the application and a colon. Your application may run twice in one company. Then add the name of the installation, such as `crm:eu/exports/q4`.
- **One list can have up to 10,000 items and 3 MB**, and the whole answer up to 16 MB. The collector cuts off the rest of a longer list and marks it as incomplete. Split such a list into parts with their own `scope`, such as one for each department. One part must be called `main`. When nothing is left in a part, go on sending it with an empty list. Keep the names of the parts, because XGRC takes 1,000 lists of one source at most, counted over all facts and all time.
- **One item can have up to 32 attributes**, an `id` with 512 characters, and texts with 1,024 characters. An item with more is left out, and the list isn't complete.
- **One installation can have about 100,000 results**, one for each thing and each check about it. XGRC refuses a list with more. Group the things then.

## People

People of the company and people of its customers need different lists.

| | People of the company | People of customers |
| --- | --- | --- |
| Who they are | Everybody at the company with access to the application | Administrators and users at the customers |
| How to list them | A fact with `accounts: true` | An ordinary fact with attributes of your own |
| What XGRC does | Finds accounts of people who left. Each account is in the access review and needs a person | Only applies your rules |

Customers in the list of accounts would look like unknown employees, and somebody would have to explain each one.

A fact with `accounts: true` has exactly these attributes, and each is a text:

| Attribute | Value |
| --- | --- |
| `kind` | `person`, `guest`, `service`, or `unknown`. Use `service` for a program |
| `state` | `active`, `suspended`, or `deleted` |
| `administrator` | `yes`, `no`, or `unknown` |
| `secondFactor` | `on`, `off`, or `unknown` |
| `createdAt`, `lastSignInAt` | A time such as `2026-12-01T00:00:00Z`, or an empty text when you don't know it |
| `linkIssuer`, `linkId` | Where and under which number the same person is in the company directory, or both empty |

Any other value, such as `yes` for `secondFactor`, makes the whole list unknown. Then nobody finds people who left in this application, and XGRC says so on the page of the application and on the home page. The rules also list `profileDigest`, but the collector adds it, so your answer must not have it.

`linkIssuer` and `linkId` matter most. With them, XGRC finds the person in the company directory by itself:

| Identity provider | `linkIssuer` | `linkId` |
| --- | --- | --- |
| Keycloak | Address of the realm, the claim `iss` | The claim `sub` |
| Microsoft Entra ID | The claim `iss` of a version 2.0 token | The claim `oid`. `sub` is different in each application |

Without them, somebody has to match each account by hand.

**Never send names, email addresses, or phone numbers**, neither of employees nor of customers. XGRC takes the names of employees from the company directory. The collector refuses a list with an email address or with a phone number that begins with a plus sign. It can't recognize a name, so check this yourself.

## Let the collector in

Don't give these lists to just anybody. The collector sends `Authorization: Bearer <token>` with each request. Support at least one of these ways:

| Way | What the application checks |
| --- | --- |
| A token from the identity provider of the company | Signature, issuer, audience, and expiry, as for people. Also check that the token belongs to the account of the collector |
| A fixed token | That it's equal to the configured one. It's the simplest way, but a stolen token works until somebody changes it |

Give this account only the right to read these two addresses.

## Try it

The command `check` of the collector reads both addresses and shows what it would send. It doesn't send anything, and it works without an XGRC server:

```shell
docker run --rm --network host -v "$PWD/token:/token:ro" \
  -e XGRC_APP_URL=http://localhost:8000/v1/xgrc -e XGRC_APP_TOKEN_FILE=/token \
  xgrc-collector-app check
```

Build the image first, as described in [Check and connect](../deploy/app/README.md#check-and-connect). User 185 in the container has to be able to read the token file. On macOS or Windows, leave out `--network host`, and use `http://host.docker.internal:8000/v1/xgrc` with `-e XGRC_ALLOW_HTTP=true`.

A mistake looks like this, with the name of the field, what it must be, and never the wrong value:

```text
Rules of crm: facts: 3, controls: 2

crm.exports, localhost:8000/main: UNKNOWN, FIELD_UNEXPECTED onwer, items: 0

crm.people, localhost:8000/main: UNKNOWN, FIELD_WRONG secondFactor (secondFactor must be on, off, or unknown), items: 0
```

The exit code is 0 only when the rules load and each list is complete, so you can run `check` in your tests. The page of the collector [explains every reason](../deploy/app/README.md#if-something-is-missing).
