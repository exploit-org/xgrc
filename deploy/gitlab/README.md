# GitLab collector

Use this page to connect GitLab groups to XGRC. The collector reads the settings of one or more GitLab groups. It works with `gitlab.com` and with your own server. It only reads: it sends `GET` requests and GraphQL queries, and it never asks for code, CI/CD variables, or job artifacts.

## Role of the token

GitLab has no read-only owner. A token has a scope, which stops all changes, and a role, which decides what it sees. Most security settings are visible only to an owner.

| Role in the top-level group | What the collector can prove |
| --- | --- |
| Security Manager or Developer | Two-factor requirement of the group, projects, protection of the default branch, required pipelines, scans, and the list of members |
| Owner | Also the second factor of each member, access tokens of groups and projects, and approvals |

With the lower role, the facts that need an owner are marked as incomplete, and their status is unknown. The other facts keep working.

**The scope `read_api` can't change anything, but it opens everything that its role can read.** For an owner, that includes source code and the values of CI/CD variables, although the collector requests neither. Somebody who steals the token could read them. Keep the token only on the machine of the collector. If your server has version 19.2 or later, use a [fine-grained token](https://docs.gitlab.com/auth/tokens/fine_grained_access_tokens/), which leaves them out:

| Permission, each only **Read** | What needs it |
| --- | --- |
| Group, Project, Member, User, Metadata | Settings of the group, projects, and people |
| Protected Branch, Approval Configuration, Approval Rule | Protection of the default branch |
| Pipeline, Job, Security Setting | Scans |
| Resource Access Token | Age of access tokens |

## Create the token

A service account is better than a person, because it stays when the person leaves.

1. In the top-level group, open **Settings > Service accounts** and create an account. On your own server, an administrator may have to do it.
2. Invite the account to the group with the role **Owner**.
3. Create a personal access token for this account with the scope `read_api`, or a fine-grained token with the permissions from the table.
4. Note the expiration date. GitLab allows one year at most by default. After that, the collector reports `The token was rejected (401)`.

A [group access token](https://docs.gitlab.com/user/group/settings/group_access_tokens/) works too. GitLab.com has them only with Premium and Ultimate. Each token belongs to one group, so start one collector for each group then.

## Settings

| Variable | Value |
| --- | --- |
| `XGRC_KEY_FILE` | The collector's own signing key. The server address and the source ID are kept next to it |
| `XGRC_GITLAB_GROUPS` | Top-level groups, separated by commas, such as `acme,platform`. Everything below them is included |
| `XGRC_GITLAB_TOKEN_FILE` | A file with the token |
| `XGRC_GITLAB_URL` | Address of your own server, such as `https://gitlab.example.com` or `https://example.com/gitlab`. The default is `https://gitlab.com` |
| `XGRC_TRUST_CA_FILE` | Optional PEM file with a private certificate authority. It applies to GitLab and to the XGRC server |
| `XGRC_HTTPS_PROXY` | Optional proxy, such as `http://proxy.example.com:3128`. It applies to both too |
| `XGRC_INTERVAL` | Time between two reads. The default is `PT6H` |

The collector reads the token file again each time, so you can replace the token without a restart.

## Run

Build the image from the repository root:

```shell
./gradlew :collector-gitlab:installDist
docker build -f collector-gitlab/src/main/docker/Dockerfile.jvm -t xgrc-collector-gitlab .
```

The container runs as user 185. Give it a directory with the token and the settings:

```shell
sudo install -d -o 185 -g 0 -m 700 /etc/xgrc
sudo install -o 185 -g 0 -m 400 gitlab-token /etc/xgrc/gitlab-token
sudo install -o 185 -g 0 -m 400 collector-gitlab.env /etc/xgrc/collector-gitlab.env
```

The file `collector-gitlab.env` has the settings, one in each line:

```text
XGRC_KEY_FILE=/etc/xgrc/collector-gitlab.key
XGRC_GITLAB_URL=https://gitlab.com
XGRC_GITLAB_GROUPS=acme
XGRC_GITLAB_TOKEN_FILE=/etc/xgrc/gitlab-token
```

Create an invitation on the server and save it as `invite.txt`. Then connect the collector with the address of your server:

```shell
sudo docker run --rm -i -v /etc/xgrc:/etc/xgrc --env-file /etc/xgrc/collector-gitlab.env \
  xgrc-collector-gitlab enroll https://xgrc.example.com < invite.txt
```

The code works once and for one hour. At the end, the command prints the key ID of the server. Compare this ID with the one that XGRC shows. Then [send the source for approval](../../docs/installation.md#connect-a-source). Until somebody approves it, its answers don't count.

Start the collector:

```shell
sudo docker run -d --name xgrc-collector-gitlab --restart unless-stopped --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges -v /etc/xgrc:/etc/xgrc:ro \
  --env-file /etc/xgrc/collector-gitlab.env xgrc-collector-gitlab
```

## What depends on the plan

| Fact | GitLab Free | Premium | Ultimate |
| --- | --- | --- | --- |
| Two-factor requirement, projects, protected branches, required pipelines, members | Yes | Yes | Yes |
| Required approvals | Unknown. GitLab doesn't enforce approvals in this plan, so nothing can prove them | Yes | Yes |
| Secret detection | Yes, when the pipeline runs it | Same | Also through push protection |
| Dependency scanning | Only when another scanner publishes its report as `dependency_scanning` | Same | Yes |

## Contents of the answer

- **The most permissive rule counts.** If several rules match a branch, GitLab applies the one that allows the most. The collector does the same. A branch counts as closed only when each matching rule says **No one** for pushes. A person, group, or deploy key in a rule can push.
- **Approvals count only when the author can't get around them.** The collector reports how many approvals are required, whether authors can approve their own work, and whether they can lower the number in their own merge request. If several rules apply, it reports the highest number.
- **A scan counts when it ran.** The collector looks at the latest five pipelines of the default branch for a finished job with a report. A line in `.gitlab-ci.yml` isn't enough. It leaves the reports closed, because they contain the secrets that were found.
- **A list of software (SBOM) isn't a scan.** A project that publishes only a CycloneDX file counts as not scanned, unless GitLab itself says that dependency scanning ran.
- **Hidden projects are noticed.** GitLab tells how many projects the group has, also when the token can't see some. The answer is then incomplete, with the number of missing projects.
- **Archived and empty projects appear only in the inventory.**
- **Maintainers can change the rules.** The answer about projects says so in its `bypass` parameter.

### Two-factor requirement on your own server

Turn the requirement on for the group, even if an administrator already did it for the whole server. Only administrators can read the setting of the server, so without the one of the group the answer is unknown.

The requirement of a group doesn't cover people who are only in one project.

### People

Each list of GitLab lacks somebody. The collector joins the lists of all groups and projects:

- Somebody who is only in single projects counts as a guest.
- Owners of the group or of a group below count as administrators. A custom role is unknown, because it can have more rights than its level says.
- The second factor needs the Owner role and version 19.4 or later. Without them it's unknown.
- Signing in opens a deactivated account again, so it counts as open. Blocked accounts are closed.
- For the last sign-in, the collector reports the day of the last activity.
- Bots of access tokens and service accounts count as programs.
- Names and addresses travel separately from the signed evidence, and XGRC can delete them.
- GitLab stores only a name from your directory and no permanent number. So XGRC suggests connections by address and never makes them itself.

Administrators of the server aren't members, so they aren't in the list. If somebody invited a group that the token can't see, its members are missing. On GitLab.com, the collector notices this with the Owner role.

### Access tokens

The collector lists active tokens of groups and projects with their name, scopes, creation date, and expiration date. GitLab never shows the value of a token. Personal tokens, deploy tokens, and deploy keys aren't in the list.

## Names and numbers

A project appears under its path, such as `acme/platform/api`. XGRC recognizes it by its number, so it stays the same asset after a rename or a move. The identity is `gitlab:project/<number>`, and on your own server `gitlab:project/gitlab.example.com/<number>`. For the same reason, the group is called `acme@gitlab.example.com` there.

A read takes up to nine minutes for each group and fact. The collector sends one request after another and waits when GitLab asks to. GitLab.com allows [fewer requests](https://docs.gitlab.com/user/gitlab_com/#rate-limits-on-gitlabcom) on the Free plan. If the time runs out, the collector sends what it has and marks the answer as incomplete.
