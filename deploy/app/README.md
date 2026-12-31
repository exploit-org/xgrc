# Application collector

Use this page to connect an application that describes itself, such as a CRM, a back office, or a product of another company. The application needs [two addresses for XGRC](../../docs/applications.md), which its developer adds.

The program is the same for each application. Run one collector for each, with its own key, next to the application. A stolen key or token then opens only one of them.

## What it reads

- **Only two addresses**, `<base>/controls` and `<base>/assets`. It asks without parameters, so its access can't be used to ask for anything else.
- **No names, email addresses, or phone numbers.** If an answer has another field than the rules of the application list, or an email address, the collector refuses the list. The log then has the field without its value.
- **Only the address in the settings**, because the token must not go anywhere else. A redirect counts as a failure.

XGRC shows what the application says about itself. Somebody who controls the application can make it lie.

## The rules need an approver

The application says what counts as good, so it could also make its own check weaker. Its rules count only after a person has read them:

1. The collector sends the rules with each read, before the lists. You don't copy a file to the server.
2. An approver finds **Read the new rules** on the home page. The page shows what's new, removed, or changed, and marks what may lower protection. The commands stand apart, because somebody may paste them later.
3. With **Approve**, the rules count at once. With **Reject**, nothing changes.

Until then, the earlier rules count. For a new application, there are none, so XGRC takes no lists yet. One approval is enough for all installations that bring the same file.

| Situation | What happens |
| --- | --- |
| An installation still has an earlier version that somebody approved | Nobody is asked again. Its lists count by the rules in use, if they fit |
| Installations have different versions | The version that somebody approved last counts for both |
| The application goes back to an earlier version | An approver opens the application under **Assets > Sources** and selects **Use this version** |
| The file changes while somebody reads it | The approval is refused, and the person reads the new file |
| The file has a mistake | The earlier rules stay. The source in XGRC and the log of the collector say what's wrong |
| You remove the application | Its rules stay. A requirement that needs them says that the proof is missing, until somebody turns off the link |
| The [catalog directory](../../docs/catalog.md) of the server has a file for the same application | The file on the server counts, and the page of the application says so. Remove it and restart the server to use the rules that the application brings. An approver has to read them first. Until then, nobody reads the application, and **Offboarding** is unknown, so do it when an approver has time |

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

XGRC keeps two installations of an application apart by their host, port, and path. The usual path `/v1/xgrc` isn't shown. Don't change the address of an installation without a reason, because XGRC then takes it for another one.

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
sudo docker run --rm -v /etc/xgrc-crm:/etc/xgrc:ro --env-file /etc/xgrc-crm/collector.env \
  xgrc-collector-app check
```

Then invite the collector. An administrator opens **Assets > Sources > + Source** and selects **Your own application**. The short name is the first part of all IDs in the rules, such as `crm`. Its developer knows it. The next page has the invitation, the settings, and both commands for the way in which the collector signs in.

Then connect the collector:

```shell
sudo docker run --rm -i -v /etc/xgrc-crm:/etc/xgrc --env-file /etc/xgrc-crm/collector.env \
  xgrc-collector-app enroll https://xgrc.example.com < invite.txt
```

At the end it prints the key ID of the server. Compare this ID with the one that XGRC shows.

For a second installation of the same application, open the page of the application and select **+ Installation**. Give it another source name and use another directory, such as `/etc/xgrc-crm-2`.

## Read on a schedule

Let a timer start the collector with `once`, such as every six hours. Between two reads, there is no process to break into:

```shell
sudo docker run --rm --name xgrc-collector-crm --read-only --tmpfs /tmp --cap-drop ALL \
  --security-opt no-new-privileges -v /etc/xgrc-crm:/etc/xgrc \
  --env-file /etc/xgrc-crm/collector.env xgrc-collector-app once
```

The collector keeps the last good rules next to its key, as `collector.key.rules`, so it has to be able to write there. With this file, it can report everything as unknown when the application doesn't answer at the next start.

The exit code is 0 when the server accepted everything, also when a list was unknown or the rules wait for an approver. It's 1 when the rules have a mistake, or when the application doesn't answer at the first start. Let the timer report a failure. Without `once`, the collector stays and reads every `XGRC_INTERVAL`. While rules wait, it asks XGRC once a minute, and reads again soon after the approval.

Limit what a stolen token can do:

- Let the application accept the account of the collector only from the address of its machine.
- Allow the machine to connect only to the application, the identity provider, and XGRC.

After the first run, an approver [reads the rules](#the-rules-need-an-approver). With `once`, run the last command again after that. After the first answer, [send the source for approval](../../docs/installation.md#connect-a-source). Until somebody approves it, its answers don't count. Then link the controls of the application to your requirements. The page of each control [suggests some](../../docs/audit-preparation.md#link-suggested-requirements).

## If something is missing

`check` and the log have the reason. XGRC shows it at the source too.

| Reason | What to do |
| --- | --- |
| "The rules of the application cannot be used" | The text after it says what's wrong in `controls`. Everything is unknown with the reason `RULES_INVALID` until it's repaired |
| "The rules of the application cannot be read" | `controls` didn't answer, also not at an earlier start. The collector doesn't send anything |
| "XGRC did not take the rules" | The text after it says why, such as a name that's already taken |
| `RULES_WAITING` | An approver has to read the new rules first |
| `OBSERVATION_INVALID` | The list doesn't fit the rules in use. This happens when the installation has an earlier version with other fields |
| `NOT_UTF_8` | `controls` isn't a text in UTF-8 |
| `SIGN_IN_FAILED` | Check the token file, or the client and its secret. The log has a second line about it |
| `HTTP_401`, `HTTP_403` | The application doesn't accept the token |
| `HTTP_` with a number from 300 to 399 | The application redirects. Set `XGRC_APP_URL` to the final address |
| `FIELD_UNEXPECTED`, `FIELD_MISSING`, `FIELD_WRONG` | The list doesn't fit the rules. The name of the field follows. A question mark stands for a name that isn't one. An `identity` must begin with the name of the application and a colon |
| `PERSONAL_DATA` | The field after it has an email address or a phone number. The application must not send it |
| `TOKEN_INSIDE` | `assets` repeats the token of the collector, so nothing of it is sent |
| `ID_REPEATED` | Items of the same list share an `id` |
| `FACT_MISSING` | The application has no list for this fact. An empty list is fine |
| `FACT_UNEXPECTED` | The answer has a fact that isn't in the rules, so everything is unknown |
| `MAIN_SCOPE_MISSING`, `SCOPE_REPEATED` | One list of each fact has the scope `main`, and no scope is there twice |
| `UNEXPECTED_ANSWER` | The answer isn't valid JSON, or it's nested too deeply |
| `ANSWER_TOO_LARGE`, `LIMIT_EXCEEDED` | Group the things, or [split the list](../../docs/applications.md#the-things) |
| `HttpTimeoutException` | The application didn't begin its answer within 30 seconds, also not when asked again |
| `READ_TIMEOUT` | The whole answer took longer than three minutes, with all repetitions |
| Any other | A code of the application itself, or the type of the failure, such as `ConnectException` |
