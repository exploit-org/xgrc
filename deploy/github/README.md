# GitHub collector

Use this page to connect a GitHub organization to XGRC. The collector reads the settings of one GitHub organization. It works with `github.com` and GitHub Enterprise Server. It can't read code, issues, or secrets, and it can't change anything.

## Permissions

Create the app with these permissions, all **read-only**:

| Permission | Why it is needed |
| --- | --- |
| Metadata, for the repository | [Lists the repositories](https://docs.github.com/en/rest/repos/repos#list-organization-repositories) and [the ruleset rules of a branch](https://docs.github.com/en/rest/repos/rules#get-rules-for-a-branch). GitHub adds it to every app |
| Administration, for the repository | Reads [classic branch protection](https://docs.github.com/en/rest/branches/branch-protection#get-branch-protection), the state of [vulnerability alerts](https://docs.github.com/en/rest/repos/repos#check-if-vulnerability-alerts-are-enabled-for-a-repository), and the state of [secret scanning](https://docs.github.com/en/rest/repos/repos#list-organization-repositories) |
| Administration, for the organization | Shows whether the organization [requires two-factor authentication](https://docs.github.com/en/rest/orgs/orgs#get-an-organization) and lists the [installed apps](https://docs.github.com/en/rest/orgs/orgs#list-app-installations-for-an-organization) |
| Members, for the organization | Lists the [members](https://docs.github.com/en/graphql/reference/orgs) with their role and second factor, and the [guests](https://docs.github.com/en/rest/orgs/outside-collaborators#list-outside-collaborators-for-an-organization) in single repositories. This shows who still has access after leaving the company |

GitHub documents these endpoints in [Permissions required for GitHub Apps](https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps). The two-factor setting is an exception: GitHub documents it for organization owners and not for apps. If GitHub hides the setting, the collector marks the answer as incomplete.

For every read, the collector requests a new token with exactly the permissions that this read needs, even if the app has more. The token expires after one hour.

If the organization has not accepted **Members** yet, only the list of people is missing. The answer then has the reason `MEMBERS_PERMISSION_MISSING`, and everything else works. After you add a permission to an existing app, an owner of the organization has to accept it.

## Create the app

1. Open the organization's **Settings > Developer settings > GitHub Apps** and select **New GitHub App**.
2. Enter a name and a homepage URL. Clear **Active** under **Webhook**.
3. Select the four permissions from the table with **Read-only** access. Leave the others unchanged.
4. Under **Where can this GitHub App be installed?**, select **Only on this account**, and create the app.
5. Note the **App ID**, then select **Generate a private key**. GitHub downloads a `.pem` file.
6. Select **Install App**, choose the organization, and select **All repositories**. With selected repositories, every answer is marked as incomplete, because nobody would see what is missing.
7. Note the number at the end of the page address. It is the installation ID.

## Settings

| Variable | Value |
| --- | --- |
| `XGRC_KEY_FILE` | The collector's own signing key. The server address and the source ID are kept next to it |
| `XGRC_GITHUB_ORGANIZATION` | Name of the organization, as in its address |
| `XGRC_GITHUB_APP_ID` | App ID or client ID |
| `XGRC_GITHUB_INSTALLATION_ID` | Installation ID |
| `XGRC_GITHUB_APP_KEY_FILE` | The `.pem` file from GitHub. PKCS #8 works too |
| `XGRC_GITHUB_TOKEN_FILE` | A file with a personal access token, in place of the three app settings |
| `XGRC_GITHUB_API_URL` | For an Enterprise Server: `https://github.example.com/api/v3`. The default is `https://api.github.com` |
| `XGRC_TRUST_CA_FILE` | Optional PEM file with a private certificate authority. It applies to GitHub and to the XGRC server |
| `XGRC_HTTPS_PROXY` | Optional proxy, such as `http://proxy.example.com:3128`. It applies to both too |
| `XGRC_INTERVAL` | Time between two reads. The default is `PT6H` |

Keys and tokens are read only from files. The collector reads the files again each time, so you can replace a key without a restart.

## Run

Build the image from the repository root:

```shell
./gradlew :collector-github:installDist
docker build -f collector-github/src/main/docker/Dockerfile.jvm -t xgrc-collector-github .
```

The container runs as user 185. Give it a directory with the keys:

```shell
sudo install -d -o 185 -g 0 -m 700 /etc/xgrc
sudo install -o 185 -g 0 -m 400 xgrc-reader.private-key.pem /etc/xgrc/github-app.pem
```

Create an invitation on the server. Then connect the collector with the address of your server:

```shell
docker run --rm -it -v /etc/xgrc:/etc/xgrc -e XGRC_KEY_FILE=/etc/xgrc/collector-github.key \
  xgrc-collector-github enroll https://xgrc.example.com
```

Paste the code of the invitation at the prompt. The code works once and for one hour. The command creates the signing key and registers its public part. At the end it prints the key ID of the server. Compare this ID with the one that XGRC shows. Then [send the source for approval](../../docs/installation.md#connect-a-source). Until somebody approves it, its answers don't count.

Start the collector:

```shell
docker run -d --name xgrc-collector-github --restart unless-stopped \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  -v /etc/xgrc:/etc/xgrc:ro \
  -e XGRC_KEY_FILE=/etc/xgrc/collector-github.key \
  -e XGRC_GITHUB_ORGANIZATION=acme \
  -e XGRC_GITHUB_APP_ID=123456 \
  -e XGRC_GITHUB_INSTALLATION_ID=7890123 \
  -e XGRC_GITHUB_APP_KEY_FILE=/etc/xgrc/github-app.pem \
  xgrc-collector-github
```

## Use a personal token instead

An app is safer, because its tokens live for one hour and don't belong to a person. If you can't create one, use a [fine-grained token](https://github.com/settings/personal-access-tokens) of an organization owner:

- **Resource owner:** the organization
- **Repository access:** all repositories
- **Repository permissions:** read-only access to Metadata and Administration
- **Organization permissions:** read-only access to Administration and Members

Save it to a file and set `XGRC_GITHUB_TOKEN_FILE`. Don't use a classic token: the scopes it needs, `repo` and `admin:org`, also allow changes.

GitHub doesn't say when a token sees only a part of the repositories. The collector compares the list with the number of repositories in the organization and marks the answer as incomplete when the list is shorter.

## Repositories in the inventory

The inventory lists every repository of the organization with its visibility. Archived and empty repositories are part of it. The checks apply only to active repositories with at least one commit.

A repository appears under its full name, such as `acme/api`. XGRC recognizes it by its number on GitHub, because names can change:

| Change on GitHub | Result after the next read |
| --- | --- |
| Rename | The same asset with the new name. It stays in its system |
| New repository with a name used before | A new asset |
| Transfer to another organization | The repository is gone here. If a collector reads the other organization, it is the same asset |
| Archive | The repository stays in its system, and the checks no longer apply |

The identity is `github:repository/<number>`. Numbers repeat between servers. The identity on an Enterprise Server contains its host: `github:repository/github.example.com/<number>`. For the same reason, the organization is called `acme@github.example.com` there. If you change the host name of the server, all repositories become new assets.

After you rename the organization, revoke the source. Then set `XGRC_GITHUB_ORGANIZATION` to the new name and connect the collector as a new source. The repositories are still the same assets.

## People

The collector lists everybody with an account in the organization: members, and guests who work in single repositories. For each account it reports the role, the second factor, and the day when the account was created. The number of the account identifies it, because a login can change and then belong to a stranger.

- **Names stay out of the signed evidence.** Name, login, and public address travel separately, and XGRC can delete them. The collector doesn't ask for anything else about a person.
- **The second factor is `unknown` if GitHub hides it.** GitHub documents it for organization owners. Nobody has tested yet whether an app with **Members** can see it. An unknown value never counts as good.
- **The last sign-in is always unknown,** because GitHub doesn't tell it.
- **Accounts for programs look like people.** GitHub has no sign for a shared account or a bot account with a password.
- **Microsoft Entra.** If the organization uses SAML with Entra, GitHub knows the permanent number of the person there. The collector reports it as an exact link. Other systems send only an address, and an address isn't proof, so XGRC suggests these connections. For Google Workspace, the collector reports the place without a number. SAML that is set up for a whole enterprise isn't visible to the app.

A personal token has to belong to a member of the organization, because GitHub shows only public members to outsiders.

## Installed apps

The collector lists the GitHub Apps that the organization lets in, because each one can belong to a vendor. It reports the name, the owner, the install date, and the permissions that allow changes. GitHub hides the name and the owner of a private app. The list has no apps that sign in through OAuth 2.0 and no personal tokens.

## Contents of the answer

- **Rules from both systems count.** GitHub enforces rulesets and classic protection together and applies the strictest rule. The collector does the same.
- **Bypass isn't reported.** GitHub shows who can bypass a ruleset only to accounts that can edit it. For the same reason the collector doesn't report that administrators can bypass classic protection. Each answer says so in its `bypass` parameter.
- **A status check must have a name.** The switch "Require status checks" without any check doesn't count. A required workflow counts.
- **Protection is read only for active repositories with commits.** Archived and empty ones appear only in the inventory.
- **Private repositories of a free organization count as unprotected.** GitHub has no branch protection for them in this plan.
- **Unknown is never a no.** When a permission is missing, the answer about its protection leaves the repository out, and the reason mentions the permission. The repository still appears in the inventory.

A read takes up to nine minutes. The collector sends three requests for each repository, one after another, as [GitHub recommends](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api#avoid-concurrent-requests). If time or the [rate limit](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) runs out, the collector sends what it has and marks the answer as incomplete.

The collector requests version `2022-11-28` of the API. GitHub [supports it](https://docs.github.com/en/rest/about-the-rest-api/api-versions) until March 10, 2028.
