# GitLab issues

Use this page to write findings into GitLab issues. People who write code then see what to repair where they already work, and they don't have to open XGRC. When a source sees the repair, the program closes the issue.

It works with GitLab.com and with your own GitLab server, also under an address with a path such as `https://example.com/gitlab`.

The program runs apart from the server. The XGRC server has no access to GitLab. This program has no access to collectors, their keys, or the evidence. It can only read the list of open findings and report where their issues are.

## Permissions

| Where | Right | Why it is needed |
| --- | --- | --- |
| GitLab | Role **Planner** in one project | [Creates](https://docs.gitlab.com/api/issues/#create-an-issue), closes, reopens, and comments on issues. The role can't read or push code |
| GitLab | Token scope **`api`** | GitLab has no smaller classic scope that can write issues. The role still limits it |
| Identity provider | Role `xgrc-tickets` | Opens only `/v1/tickets` on the XGRC server |

A Guest can create issues but can't close them. The role Planner can also delete issues, but the program has no function for this. The role Reporter works too, but it can read the code.

## The project must be private

Issues describe weaknesses. The program asks GitLab for the project before it reads any finding. It asks again directly before each change. It writes only in this case:

- The visibility is `private`. The program refuses `internal`, because everybody with an account on the server can read such a project.
- GitLab says that only members can read the issues. A missing or unknown value counts as public.
- The project still has the number that it had at the start of the run. Another project with the same path isn't accepted.

If one of these points is wrong, the program ends with exit code 3 and doesn't try again by itself.

Each new issue is also [confidential](https://docs.gitlab.com/user/project/issues/confidential_issues/). Members with the role Planner or higher can read it, and so can the assignee. Guests can't. If somebody opens the project later, outsiders still can't read these issues. Any of these members can remove this protection. Allow only a few people to have the role Owner, because an Owner can change the visibility of the project.

## Set it up

1. Create a private project for the work, or choose an existing one. A project without code is best.
2. In the project, open **Settings > Access tokens** and create a [project access token](https://docs.gitlab.com/user/project/settings/project_access_tokens/). Select the role **Planner** and only the scope **`api`**.
3. Write the token to a file.
4. In your identity provider, create a client that signs in with its own secret (client credentials). Give it the role `xgrc-tickets`. Its access tokens need the client ID of the XGRC server in the audience. In Keycloak, add an audience mapper for this.

GitLab.com has project access tokens only in Premium and Ultimate. In the free plan, create a [service account](https://docs.gitlab.com/user/profile/service_accounts/), add it to this one project with the role Planner, and give it a personal access token with the scope `api`.

Use a separate token, and not the one of the collector. The collector can only read, and it should stay that way.

A token expires after 365 days at the latest, unless an administrator changed the limit. **Rotate it, and don't create another one.** The account stays the same this way, and the program recognizes its own issues by the account. Then replace the content of the file. The program reads it again at the start of each run.

## Settings

| Variable | Value |
| --- | --- |
| `XGRC_SERVER_URL` | Address of the XGRC server |
| `XGRC_OIDC_ISSUER` | Address of the identity provider, the same as for the server |
| `XGRC_OIDC_CLIENT_ID`, `XGRC_OIDC_CLIENT_SECRET_FILE` | The client of this program |
| `XGRC_OIDC_SCOPE` | Optional scope, if your provider wants one |
| `XGRC_GITLAB_PROJECT` | The path with all groups, such as `acme/platform/security-work`, or the project ID |
| `XGRC_GITLAB_TOKEN_FILE` | A file with the token |
| `XGRC_GITLAB_URL` | Address of your own server as in the browser. The default is `https://gitlab.com` |
| `XGRC_INTERVAL` | Time between two runs. The default is `PT1H` |
| `XGRC_TRUST_CA_FILE`, `XGRC_HTTPS_PROXY` | Optional private certificate authority and proxy. They apply to all three connections |

Secrets are read only from files.

With the project ID, the program keeps working after somebody renames or moves the project. With the path, each run fails until you enter the new one.

## Run

```shell
./gradlew :tickets-gitlab:installDist
docker build -f tickets-gitlab/src/main/docker/Dockerfile.jvm -t xgrc-tickets-gitlab .

docker run -d --name xgrc-tickets-gitlab --restart unless-stopped \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  -v /etc/xgrc-tickets:/etc/xgrc-tickets:ro \
  -e XGRC_SERVER_URL=https://xgrc.example.com \
  -e XGRC_OIDC_ISSUER=https://sso.example.com/realms/main \
  -e XGRC_OIDC_CLIENT_ID=xgrc-tickets \
  -e XGRC_OIDC_CLIENT_SECRET_FILE=/etc/xgrc-tickets/client-secret \
  -e XGRC_GITLAB_PROJECT=acme/platform/security-work \
  -e XGRC_GITLAB_TOKEN_FILE=/etc/xgrc-tickets/gitlab-token \
  xgrc-tickets-gitlab
```

The container runs as user 185, and this user must be able to read the files. Start only one instance, because two of them can create an issue twice.

To try it once, add `once` to the end of the command.

| Exit code | Meaning |
| --- | --- |
| 0 | Everything is up to date |
| 1 | Something is left for the next run. The log says what |
| 2 | A setting is wrong |
| 3 | The project isn't private, or another one has its path now |

## Rules for issues

| Situation | What happens |
| --- | --- |
| New finding | One issue with what to fix, where, the steps, and the date. The owner is assigned if GitLab knows the user name and the person can read the issue |
| The finding is gone | One sentence, then the issue is closed |
| Somebody closed the issue, but the problem is still there | It is opened again once, with one sentence. After a second time, the program leaves it closed, and XGRC shows this |
| The problem returns later | The same issue is opened again |
| Somebody deleted the issue | A new one is created |
| Somebody moved the issue to another project | It is left alone, and the log mentions it |

- **One issue for each finding.** A hidden marker in the issue contains the ID of the finding. If the program stops between creating and reporting, the next run finds the issue by this marker. Only issues that the program wrote itself count, because anybody can copy a marker.
- **At most 20 new issues in one run,** the most important ones first. The rest follows in later runs.
- **Issues don't mention standards** such as SOC 2 and ISO 27001, or numbers of requirements.
- **Names can't do anything.** The name of a server or bucket can contain `@all` or a link. It can also be `/close` or another [quick action](https://docs.gitlab.com/user/project/quick_actions/). The program shows each word with such signs as code, where GitLab ignores them.
- **Later changes of the text or the owner in XGRC don't change an existing issue.**

The program sends one request after another and waits at least one second before each change. It follows the [rate limits](https://docs.gitlab.com/security/rate_limits/) of GitLab.

If you change to another project, the program creates new issues there. Close the old ones yourself.
