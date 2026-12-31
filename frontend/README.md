# XGRC web interface

Use this page to run, build, and change the web app. It's a Preact app that reads the API from `openapi.yaml`. The XGRC server serves the files from `dist`.

## Run it

Use Node.js 22.18 or later, or 24.

```sh
npm ci --ignore-scripts
npm run dev:example
```

Open `http://localhost:5173`. The example shows an imaginary startup and doesn't need a server. It keeps changes until you stop it. The bar "Example" changes who looks at it, and these addresses do the same:

| Address | View |
| --- | --- |
| `/example/dana` | The lead, who runs the work and proposes changes |
| `/example/anna` | An approver and director, who confirms and decides about high risks |
| `/example/oskar` | An auditor with access until a day |
| `/example/kaan` | An administrator, who sees only sources |
| `/example/theo` | An employee who looks after two systems |
| `/example/mira` | One person who is an administrator and an approver |
| `/example/lena` | An auditor whose access nobody has opened |
| `/example/sofia` | An employee who looks after nothing and reads the rules |
| `/example/start` | A company whose sources have just answered, before the owners are chosen. It begins again each time |
| `/example/leads`, `/example/started`, `/example/decides` | The same company without a new beginning. Each address signs in another person |
| `/example/quiet` | The same company without incidents |
| `/example/empty` | The first start with one person who has every role. An invited source answers after six seconds |
| `/example/large` | A company with 100 systems, 5,000 assets, 300 risks, 500 people, 40 vendors, 40 policies, 40 incidents, and 15 frameworks. The requirements of 13 frameworks are invented |

In the company of the other addresses, the area for technology has a new owner, and the area for contracts has none, because its owner refused it.

After "Mark as fixed" at a finding, the example source looks again within seconds and finds it fixed. A real source looks at its next run. Set `XGRC_EXAMPLE` to `slow`, `failing` or `signed-out` to see these states of a server.

To use a real server, set its address:

```sh
XGRC_BACKEND_URL=http://127.0.0.1:8080 npm run dev
```

## Check and build

| Command | What it does |
| --- | --- |
| `npm run check` | Checks the types |
| `npm test` | Runs the unit and contract tests |
| `npm run build` | Builds `dist` in a sandbox and checks it in Firefox. At most three browsers run at once. A browser that answers nothing any more fails its tests at once, and the run ends by itself |
| `npm run generate:api` | Writes `src/model/api.gen.ts` from `openapi.yaml`. Run it after each change of the contract |

The build needs Firefox. Set `FIREFOX_BIN` if it is in an unusual place. It uses `sandbox-exec` on macOS and `bubblewrap` on Linux. Ubuntu 24.04 refuses the namespaces of `bubblewrap` until it has a profile for AppArmor. The step for the sandbox in `.github/workflows/tests.yml` shows one. `dist` changes only after every check has passed.

The build stops when:

- a dependency differs from `package-lock.json` or from the reviewed hashes in `config/dependency-files.json`;
- the sandbox can read private files, change its inputs or use the network;
- Preact needs a permission that `config/vendor-policy/policy.json` does not give;
- the output has an unexpected file, a test module or example data;
- a page breaks the content security policy in the browser;
- the generated types, the commands for collectors or the names in `terraform.tfvars` differ from `openapi.yaml` and `deploy`.

## Serve it

The server must:

- answer every address whose first part is in `PAGES` of `tests/support/site.mjs` with `index.html`, also when a later part has a dot, such as `/requirements/iso27001/A.8.13`;
- serve the scripts and styles under `/static/`;
- send the policy from `config/security.mjs` in `Content-Security-Policy`;
- start the sign-in when a signed-out person opens any of these pages, and return to the same address after it;
- answer `/auth/logout`, which ends the session.

The lockdown script tries `eval` when it starts, and the policy blocks it. The browser console shows these blocked attempts. They are expected.

## Change it

| Place | Content |
| --- | --- |
| `src/text` | Every visible text, one file for each area. Tests refuse texts that explain the page instead of naming something |
| `src/component/page` | One page for each address |
| `src/component/peek` | The short look next to a list. It always leads to the page. It has forms only for a person, a risk and the next step of a control |
| `src/component/asset`, `system`, `risk`, `policy` and others | Parts that several pages share |
| `src/component/approval` | Changes that wait for a second person. The same card stands in the list and on the page of the thing |
| `src/component/person` | One person with accounts and what can be done about them. The page and the short look show the same `PersonView` |
| `src/component/area` | Who answers for the five areas: the picker with suggestions, the page of the owners, "Not mine" |
| `src/component/work` | The one list of a person. The first item is large. `useWorkAction` makes the call that the server has prepared for a click |
| `src/component/finding` | Ways to fix something, and its due date and owner. `util/shell.ts` takes the comments out of shell commands, because zsh does not take them |
| `src/component/account` | Accounts without a person, shared accounts, and the places that accounts come from |
| `src/component/access` | Roles, auditors, and the page of an auditor without access |
| `src/component/control` | A control with the one step that closes it, `NextStepBox` |
| `src/component/framework` | The tabs of one framework: requirements, scope, statement of applicability, audit package |
| `src/component/data` | Kinds of data and their classes |
| `src/component/incident` | One incident with its next step and running clocks, the list, and the rules. `useEditing` lets a link open the form of something that is missing |
| `src/component/recovery` | Questions about an outage, and the targets of a system next to what was measured. `RestoreFields` takes the times of a restore test |
| `src/component/review` | Reviews of access. `PlaceView` asks about flagged accounts one by one and keeps the rest together |
| `src/component/policy` | Policies with their blanks and their approval. `StopBar` counts down the 30 seconds by the number of the server |
| `src/component/policy/editor` | The policy editor. `useDraft` saves the text while somebody writes and goes back step by step |
| `src/component/form` | Fields and the frame of forms. `Picker` finds one of hundreds, and `ManyOf` several. `InlineForm` changes a value in its place. `FileField` takes one file and `ProofsField` several with a link |
| `src/service` | Requests, sign-in, addresses, and unsaved input |
| `src/util` | Logic and hooks |
| `src/model` | Generated types of the API and a few own ones |
| `tests/support/example` | The example server. It reads the real catalog, and takes the permissions from `x-roles` in `openapi.yaml` |

Some rules hold for every page:

- Everything has one address. A list opens a short look only on screens wider than 1180 pixels.
- A value that the tool decided says why and can be changed and taken back.
- The server sorts the list of a person, and the interface keeps this order.
- Something without an owner of its own belongs to the owner of its area, who does not have to accept it. "Not accepted yet" is only for an own owner.
- No text says that somebody gets a message, because nobody does.
- Commands, names, and reasons come from others. They are only ever text, and a command is copied exactly as it is shown.
- Only `PROVEN` is green. "Nothing to check" and "Does not apply" have an outline and never count as a success.
- A change that waits looks like nothing has changed. `record` returns null for it, and the page shows `WaitingBox`.
- A file goes to the server on its own, before the form. A picture or a PDF is shown first, and the form waits until the upload is done.
- What a person wrote can be erased later. Show such a text with `Written` or `wordsOf`, and a file with `StoredFile`.
- Times of an incident have the zone of the reader. Times of evidence are in UTC.
- Nobody can confirm a change before all of it was on the screen. Critical ones are never confirmed together with others.
- Pages of an owner never mention a standard. A test searches their text.
- A list with more than ten lines has `FilterBar`. The address keeps the search and the filters. A longer list starts folded and says how much it hides.
- No page looks for a framework by its ID. What differs between frameworks comes from the server, such as `hasApplicabilityStatement`.

Texts of checks, requirements, and templates come from the server. Change them in `catalog`.

To update a dependency, review its changes and then its new hashes:

```sh
npm run review:dependencies
npm run review:dependencies -- --write
npm run review:runtime
```

The last command writes the permissions that Preact uses to `config/vendor-policy/policy.review.json`. Compare the file with `policy.json` before you replace it.
