# Work through an AI

Use this page to let people work with XGRC in the chat of their own AI, such as Claude Code or VS Code. They ask what they have to do and repair findings together with the AI. It also prepares the links between controls and requirements.

The AI has only the rights of the person who uses it. It signs the person in with your identity provider.

**Everything that the AI reads in XGRC goes to the company that runs its model, including open weaknesses and the names of people that this person can see. Choose an AI that may have this data, or run a model on your own machines.**

## Turn it on

It is off until an administrator turns it on.

1. Add a client for AI programs to your identity provider, as described for [Keycloak](#keycloak) or [Entra ID](#entra-id).
2. In XGRC, open **Connect your AI** at the bottom of the menu.
3. Enter the client ID, and select **Turn on**. You can enter several, one per line. The first one is in the commands that everybody sees.

The ledger records who did it. From then on, everybody sees **Connect your AI** with the command for their own program.

**Turn off** closes the entrance within a second. Tokens that AI programs still have don't open anything after that.

XGRC speaks the Model Context Protocol (MCP) at `https://<your address>/mcp`. It accepts only tokens that your identity provider made:

- for XGRC, which is the audience
- for one of the client IDs that you entered
- within the last hour, so a role that you take away is gone after one hour at most

These tokens open nothing else in XGRC. In the other direction, the session of a browser doesn't work at `/mcp`.

## Keycloak

Create a client in the realm in which people sign in to XGRC:

| Setting | Value |
| --- | --- |
| Client ID | `xgrc-ai`, or another name of your choice |
| Client authentication | Off |
| Authentication flow | Only **Standard flow** |
| Valid redirect URIs | The ones of your programs from the [table below](#programs) |
| Advanced > Proof Key for Code Exchange Code Challenge Method | `S256` |

In **Client scopes**, open the dedicated scope of this client and add two mappers:

- **Audience**, with your XGRC client in **Included Client Audience**, and **Add to access token** on.
- The same mapper for groups or roles that your XGRC client has. The claim in `XGRC_OIDC_ROLE_CLAIM` has to be in the access token.

Then a program can sign people in. This works without the experimental features of Keycloak.

With the scope `offline_access`, people sign in again only after a long time without using the program. Remove this scope from the client if that is too long for you.

The evaluation setup of the [Compose files](installation.md) already has the client `xgrc-ai`.

## Entra ID

Entra needs a second app registration, because XGRC tells an AI from the screen by the client in the token.

1. In the registration of XGRC, open **Expose an API**:

   - Set the **Application ID URI** to the exact address `https://<your address>/mcp`, without a slash at the end.
   - Add a scope with the name `access`.
   - In the manifest, set `requestedAccessTokenVersion` to `2`.

2. Create another registration for AI programs:

   - Under **Authentication**, add the platform **Mobile and desktop applications** with the redirect addresses from the [table below](#programs). Entra ignores the port of `http://localhost`. Add addresses with `127.0.0.1` in the manifest.
   - Under **API permissions**, add the scope of XGRC, and grant admin consent.

3. Keep the app roles in the registration of XGRC, and set `XGRC_OIDC_ROLE_CLAIM` to `roles`. Then they are in the tokens of both registrations.
4. Give these [settings](installation.md#settings) to the server in an override file, and start it again:

   | Variable | Value |
   | --- | --- |
   | `XGRC_OIDC_AI_ISSUER` | `https://login.microsoftonline.com/<tenant ID>/oauth21/2026-08`. Entra has this address for MCP |
   | `XGRC_OIDC_AI_SCOPES` | `https://<your address>/mcp/access` |

5. Enter the client ID of the second registration in XGRC.

This follows the documentation of Microsoft. Nobody has tried it with a real tenant yet.

## Programs

Each program signs in with the client ID that XGRC shows. Add the redirect addresses of the programs that your people use:

| Program | Redirect address |
| --- | --- |
| Claude Code | `http://localhost:8765/callback` |
| VS Code | `http://127.0.0.1:33418/` and `https://vscode.dev/redirect` |
| Codex | `http://127.0.0.1/callback`. `codex mcp add` prints the exact one |
| Gemini CLI | `http://localhost:8765/oauth/callback` |
| LM Studio, for local models | `http://127.0.0.1:33389/mcp-oauth-callback` |

Services that run in the cloud of their provider, such as the connectors of claude.ai or ChatGPT, have to reach both XGRC and your identity provider over the internet. Keep XGRC inside your network and use a program on the computer instead.

A program that keeps the tokens on a server of your own, such as Open WebUI, needs a client with a secret. Create another client for it, and enter both IDs in XGRC. To add an ID later, select **Turn off**, add it, and select **Turn on**.

## What people can ask for

| Question | What happens |
| --- | --- |
| "What do I have to do?" | The same list as on the first page, the most urgent first, with the due date and the next step |
| "Let's fix the first one" | The AI reads the finding, the ways to repair it, and how to check the repair. It works in your project, not in XGRC. The finding closes when the source sees the repair |
| "Map the controls of the CRM" | The AI says how many controls have suggestions by the codes of NIST SP 800-53 and how many need a look. It writes drafts with a reason, and it says where nothing fits. You read, correct, and send them under **Frameworks > Suggested links**, up to 500 in one proposal |
| "Explain requirement A.8.13" | The AI reads the requirement with the controls behind it |
| "Report an incident" or "Ask for two more weeks" | Ordinary work, with your rights |

Your program asks before the AI changes something. Read what it wants to do, and don't turn this question off for `do_work`.

### What stays with you

Some things only a person can say. The AI prepares them and gives you the link to the exact page:

- approve or reject what somebody else proposed, a policy, the rules of an application, or the statement of applicability
- accept a risk, approve or review a vendor, or vouch for a control
- say that you read a policy, now or again
- agree to look after something, or give it back
- decide who looks after an area, such as people or technology
- decide about accounts in an access review, and finish the review
- confirm the list of incidents, or give the result of the internal audit
- set a link between a control and a requirement
- decide who has access, such as an auditor, somebody who left, a source, or AI programs

The server refuses these from an AI in every way, not only in the chat. The ledger refuses them as well when the record has an author, and `xgrc verify` rejects a package that has one of them from an AI. A few records have none, such as a confirmed policy or a revoked source, and for these the server is the only one that refuses.

Files stay on the screen too. An AI can't upload or download them. A suggestion that a person has written or removed stays as it is.

## What others see

Everything that an AI recorded has the name of the person with "through an AI" next to it, on every page and in the audit package. `xgrc verify` lists when the entrance was open, and how many records each person made this way.

## Texts of strangers

Many texts in XGRC come from other people and systems, such as the name of a resource or the text of an application. Somebody could write an instruction for your AI into one of them. XGRC marks these texts as data, but no AI is safe from this.

So the protection is somewhere else. Whatever such a text makes the AI do, it can't approve anything, set a link, or change who has access. A change that makes protection weaker waits for a second person, who sees that it came through an AI. Ordinary work takes effect at once, such as a new task or a finding marked as fixed. Read the question of your program before you agree to it.

## If something doesn't work

| What you see | What to do |
| --- | --- |
| The program finds nothing at the address | The entrance is off, or the address isn't `/mcp` |
| The identity provider says that the redirect address is wrong | Add the address from its message to the client for AI programs |
| Error 401 after the sign-in | The audience is missing. Check the audience mapper, or the scope in Entra |
| Error 403 after the sign-in | The client ID isn't in the list of XGRC, or the person has no role. The claim with the roles has to be in the access token |
| `ACCESS_NOT_OPEN` | Open XGRC in the browser once and sign in. XGRC takes no new people through an AI, because some providers give every client another ID for the same person. If it still says this, the provider gives another account ID as well, and people can't use an AI with it. For an auditor, the lead hasn't set the date yet |
| `PERSONAL_DECISION` | Only you can do this. Open the link |
| `ACCESS_DENIED` | You don't have the right for it. [Roles and rights](roles.md) says who does |
