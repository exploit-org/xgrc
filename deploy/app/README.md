# Application collector

Use this page to connect an application that describes itself, such as a CRM, a back office, or a product of another company. The application needs [two addresses for XGRC](../../docs/applications.md), which its developer adds.

The program is the same for each application. Run one collector for each, with its own key, next to the application. A stolen key or token then opens only one of them.

## What it reads

- **Only two addresses**, `<base>/controls` and `<base>/assets`. It asks without parameters, so its access can't be used to ask for anything else.
- **No names, email addresses, or phone numbers.** If an answer has another field than the rules of the application list, or an email address, the collector refuses the list. The log then has the field without its value.
- **Only the address in the settings**, because the token must not go anywhere else. A redirect counts as a failure.

XGRC shows what the application says about itself. Somebody who controls the application can make it lie.

## Give the server the rules

The server needs the same file with the rules as the application:

1. Save the answer of `<base>/controls` as a file, such as `crm.yaml` or `crm.json`, and read it. It says what counts as good, and its commands are shown to administrators.
2. Put it into the directory in [`XGRC_CATALOG_DIRECTORY`](../../docs/installation.md#settings). The directory can only have files that end with `.yaml` or `.json`.
3. Restart the server.

Do the same when a new version of the application has other rules. If only the rules differ, the ones on the server count. If the attributes differ, the server refuses the answers, and the log of the collector has the reason `OBSERVATION_INVALID`.

## Sign in to the application

Use one of the two ways:

| Way | What to do |
| --- | --- |
| Account at your identity provider | Create a client for programs (client credentials) and let the application accept it only for these two addresses. The collector gets a new token before each read |
| Fixed token | Create a token in the application and copy it to a file. Use this only if the application can't work with your identity provider, because a stolen token works until you change it |

## Settings

| Variable | Value |
| --- | --- |
| `XGRC_KEY_FILE` | The collector's own signing key. The server address and the source ID are kept next to it |
| `XGRC_APP_URL` | The start of both addresses, such as `https://crm.example.com/v1/xgrc`. It must use HTTPS, except on `localhost` |
| `XGRC_APP_TOKEN_FILE` | File with the fixed token |
| `XGRC_APP_ISSUER` | Address of the identity provider, in place of the fixed token |
| `XGRC_APP_CLIENT_ID`, `XGRC_APP_CLIENT_SECRET_FILE` | The client and the file with its secret |
| `XGRC_APP_TOKEN_SCOPE` | Optional OAuth scope. Microsoft Entra ID needs it, such as `api://crm/.default` |
| `XGRC_TRUST_CA_FILE` | Optional PEM file with a private certificate authority. It applies to all connections of the collector |
| `XGRC_HTTPS_PROXY` | Optional proxy, such as `http://proxy.example.com:3128`. It applies to all of them too |
| `XGRC_INTERVAL` | Time between two reads. The default is `PT6H` |

The collector reads the files again each time, so you can replace a token or a secret without a restart.

XGRC keeps two applications apart by their name and host. If you run the same application twice, give each installation its own host name.

## Check and connect

Build the image from the repository root:

```shell
./gradlew :collector-app:installDist
docker build -f collector-app/src/main/docker/Dockerfile.jvm -t xgrc-collector-app .
```

The container runs as user 185. Give it a directory with its files:

```shell
sudo install -d -o 185 -g 0 -m 700 /etc/xgrc-crm
sudo install -o 185 -g 0 -m 400 crm-secret /etc/xgrc-crm/secret
sudo install -o 185 -g 0 -m 400 collector-crm.env /etc/xgrc-crm/collector.env
```

The file `collector-crm.env` has the settings:

```text
XGRC_KEY_FILE=/etc/xgrc/collector.key
XGRC_APP_URL=https://crm.example.com/v1/xgrc
XGRC_APP_ISSUER=https://sso.example.com/realms/staff
XGRC_APP_CLIENT_ID=xgrc-crm
XGRC_APP_CLIENT_SECRET_FILE=/etc/xgrc/secret
```

First look at what the collector would send. This works without a server and doesn't send anything:

```shell
docker run --rm -v /etc/xgrc-crm:/etc/xgrc:ro --env-file /etc/xgrc-crm/collector.env \
  xgrc-collector-app check
```

XGRC can't create an invitation for an application on its pages yet. An administrator uses the API, with an access token of the identity provider in the variable `TOKEN`. The kind is the name of the application in its rules:

```shell
curl --fail --silent --show-error https://xgrc.example.com/v1/invitations \
  --header "Authorization: Bearer $TOKEN" --json '{"sourceId": "crm", "kind": "crm"}' |
  python3 -c 'import json, sys; print(json.load(sys.stdin)["code"])' > invite.txt
```

Then connect the collector:

```shell
docker run --rm -i -v /etc/xgrc-crm:/etc/xgrc -e XGRC_KEY_FILE=/etc/xgrc/collector.key \
  xgrc-collector-app enroll https://xgrc.example.com < invite.txt
```

At the end it prints the key ID of the server. Compare this ID with the one that XGRC shows.

## Read on a schedule

Let a timer start the collector with `once`, such as every six hours. Between two reads, there is no process to break into:

```shell
docker run --rm --name xgrc-collector-crm --read-only --tmpfs /tmp --cap-drop ALL \
  --security-opt no-new-privileges -v /etc/xgrc-crm:/etc/xgrc:ro \
  --env-file /etc/xgrc-crm/collector.env xgrc-collector-app once
```

The exit code is 0 when the server accepted everything, also when a list was unknown. It's 1 when the application doesn't even give its rules. The collector then doesn't send anything, and the last answers stop counting after the `maxAge` of each rule, so let the timer report a failure. Without `once`, the collector stays and reads every `XGRC_INTERVAL`.

Limit what a stolen token can do:

- Let the application accept the account of the collector only from the address of its machine.
- Allow the machine to connect only to the application, the identity provider, and XGRC.

After the first answer, [send the source for approval](../../docs/installation.md#connect-a-source). Until somebody approves it, its answers don't count. Then [link the controls](../../docs/audit-preparation.md#change-the-links) of the application to your requirements.

## If something is missing

`check` and the log have the reason. XGRC shows it at the source too.

| Reason | What to do |
| --- | --- |
| "The rules of the application cannot be used" | The text after it says what's wrong in `controls`. The collector doesn't send anything until it's repaired |
| "The rules of the application cannot be read" | `controls` didn't answer. The collector doesn't send anything, unless this process has read the rules before |
| `SIGN_IN_FAILED` | Check the token file, or the client and its secret. The log has a second line about it |
| `HTTP_401`, `HTTP_403` | The application doesn't accept the token |
| `HTTP_` with a number from 300 to 399 | The application redirects. Set `XGRC_APP_URL` to the final address |
| `FIELD_UNEXPECTED`, `FIELD_MISSING`, `FIELD_WRONG` | The list doesn't fit the rules. The name of the field follows. A question mark stands for a name that isn't one. An `identity` must begin with the name of the application and a colon |
| `PERSONAL_DATA` | The field after it has an email address or a phone number. The application must not send it |
| `ID_REPEATED` | Items of the same list share an `id` |
| `FACT_MISSING` | The application has no list for this fact. An empty list is fine |
| `FACT_UNEXPECTED` | The answer has a fact that isn't in the rules, so everything is unknown |
| `MAIN_SCOPE_MISSING`, `SCOPE_REPEATED` | One list of each fact has the scope `main`, and no scope is there twice |
| `UNEXPECTED_ANSWER` | The answer isn't valid JSON, or it's nested too deeply |
| `ANSWER_TOO_LARGE`, `LIMIT_EXCEEDED` | Group the things, or [split the list](../../docs/applications.md#the-things) |
| `READ_TIMEOUT` | The application took longer than three minutes |
| Any other | A code of the application itself, or the type of the failure, such as `ConnectException` |
