# GitHub issues

Use this page to write findings into GitHub issues. People who write code then see what to repair where they already work, and they don't have to open XGRC. When a source sees the repair, the program closes the issue.

The program runs apart from the server. The XGRC server has no access to GitHub. This program has no access to collectors, their keys, or the evidence. It can only read the list of open findings and report where their issues are.

## Permissions

| Where | Right | Why it is needed |
| --- | --- | --- |
| GitHub | Read and write access to **Issues** of one repository | [Creates](https://docs.github.com/en/rest/issues/issues#create-an-issue), changes, and comments on issues |
| GitHub | Read access to **Metadata** of this repository | Reads the visibility of the repository. GitHub adds it to every app |
| Identity provider | Role `xgrc-tickets` | Opens only `/v1/tickets` on the XGRC server |

An app doesn't need any other right. For each run, the program requests a token with exactly these two permissions and only for the configured repository, even if the app could do more. The token expires after one hour.

## The repository must not be public

Issues describe weaknesses. The program asks GitHub for the repository before it reads any finding. It asks again directly before each change. It writes only if GitHub says both `private: true` and the visibility `private` or `internal`. A missing or unknown value counts as public. The program also remembers the number of the repository during a run, so another repository with the same name isn't accepted.

If the repository is public, the program ends with exit code 3 and doesn't try again by itself. Please take care of these points:

- **Existing issues become public together with the repository.** The program can't prevent this and can't delete them. Allow only organization owners to [change the visibility](https://docs.github.com/en/organizations/managing-organization-settings/restricting-repository-visibility-changes-in-your-organization).
- Everybody in the enterprise can read an `internal` repository.

## Set it up

1. Create a private repository for the work, or choose an existing one.
2. In the organization, open **Settings > Developer settings > GitHub Apps** and create an app. Clear **Active** under **Webhook**. Select **Issues** with **Read and write**, and leave the others unchanged.
3. Note the app ID and generate a private key.
4. Install the app with **Only select repositories**, and choose this one repository. Note the number at the end of the page address.
5. In your identity provider, create a client that signs in with its own secret (client credentials). Give it the role `xgrc-tickets`. Its access tokens need the client ID of the XGRC server in the audience. In Keycloak, add an audience mapper for this.

Use a separate app, and not the one of the collector. The collector can only read, and it should stay that way.

A [fine-grained token](https://github.com/settings/personal-access-tokens) works too. Limit it to this repository and to the permission Issues. All issues then appear under the name of its owner.

## Settings

| Variable | Value |
| --- | --- |
| `XGRC_SERVER_URL` | Address of the XGRC server |
| `XGRC_OIDC_ISSUER` | Address of the identity provider, the same as for the server |
| `XGRC_OIDC_CLIENT_ID`, `XGRC_OIDC_CLIENT_SECRET_FILE` | The client of this program |
| `XGRC_OIDC_SCOPE` | Optional scope, if your provider wants one |
| `XGRC_GITHUB_REPOSITORY` | Such as `acme/security-work` |
| `XGRC_GITHUB_APP_ID`, `XGRC_GITHUB_INSTALLATION_ID`, `XGRC_GITHUB_APP_KEY_FILE` | The app |
| `XGRC_GITHUB_TOKEN_FILE` | A file with a personal access token, in place of the app |
| `XGRC_GITHUB_API_URL` | For an Enterprise Server: `https://github.example.com/api/v3` |
| `XGRC_INTERVAL` | Time between two runs. The default is `PT1H` |
| `XGRC_TRUST_CA_FILE`, `XGRC_HTTPS_PROXY` | Optional private certificate authority and proxy. They apply to all three connections |

Secrets are read only from files.

## Run

```shell
./gradlew :tickets-github:installDist
docker build -f tickets-github/src/main/docker/Dockerfile.jvm -t xgrc-tickets-github .

docker run -d --name xgrc-tickets-github --restart unless-stopped \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  -v /etc/xgrc-tickets:/etc/xgrc-tickets:ro \
  -e XGRC_SERVER_URL=https://xgrc.example.com \
  -e XGRC_OIDC_ISSUER=https://sso.example.com/realms/main \
  -e XGRC_OIDC_CLIENT_ID=xgrc-tickets \
  -e XGRC_OIDC_CLIENT_SECRET_FILE=/etc/xgrc-tickets/client-secret \
  -e XGRC_GITHUB_REPOSITORY=acme/security-work \
  -e XGRC_GITHUB_APP_ID=123456 \
  -e XGRC_GITHUB_INSTALLATION_ID=7890123 \
  -e XGRC_GITHUB_APP_KEY_FILE=/etc/xgrc-tickets/github-app.pem \
  xgrc-tickets-github
```

The container runs as user 185, and this user must be able to read the files. Start only one instance, because two of them can create an issue twice.

To try it once, add `once` to the end of the command.

| Exit code | Meaning |
| --- | --- |
| 0 | Everything is up to date |
| 1 | Something is left for the next run. The log says what |
| 2 | A setting is wrong |
| 3 | The repository is public, or another one has its name now |

## Rules for issues

| Situation | What happens |
| --- | --- |
| New finding | One issue with what to fix, where, the steps, and the date. The owner is assigned if GitHub allows it |
| The finding is gone | One sentence, then the issue is closed |
| Somebody closed the issue, but the problem is still there | It is opened again once, with one sentence. After a second time, the program leaves it closed, and XGRC shows this |
| The problem returns later | The same issue is opened again |
| Somebody deleted the issue | A new one is created |
| Somebody moved the issue to another repository | It is left alone, and the log mentions it |

- **One issue for each finding.** A hidden marker in the issue contains the ID of the finding. If the program stops between creating and reporting, the next run finds the issue by this marker. Only issues that the program wrote itself count, because anybody can copy a marker.
- **At most 20 new issues in one run,** the most important ones first. The rest follows in later runs.
- **Issues don't mention standards** such as SOC 2 and ISO 27001, or numbers of requirements.
- **Names can't do anything.** The name of a server or bucket can contain `@everyone` or a link. The program shows each word with such signs as code, where GitHub ignores them.
- **Later changes of the text or the owner in XGRC don't change an existing issue.**

The program sends one request after another and waits at least one second before each change. It follows the [rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) of GitHub.

If you change to another repository, the program creates new issues there. Close the old ones yourself.
