---
title: "Identities"
order: 3
level: pipeline-threats
summary: "SEC-2: people, bots, tokens and keys that pile up across SCM, CI and registries, why one stolen account is so costly, and how to shrink and clean the list."
topics: ["IAM", "tokens", "least privilege"]
takeaways:
  - "Every account and token is an entry point; an attacker gets whatever the stolen identity may do."
  - "Problem identities: over-permissive, stale, local, external, self-registered and shared."
  - "Treat tokens as accounts with no SSO and no MFA: scope them, give them an owner and an expiry."
  - "Replace an admin PAT with a short-lived GitHub App token scoped to one repository."
  - "Routine: inventory, remove unused, shrink roles, federate, alert on new admins and write tokens."
---

## Too many keys on the ring

A delivery system is many systems: source control, CI, the registry, the cloud, the ticket tool. Each has users, groups, personal tokens, deploy keys, OAuth apps and service accounts. Most were created in a hurry, given "enough" rights and never looked at again. When an attacker steals **any** of them, the damage equals what that identity was allowed to do, and in CI/CD that is often a lot.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 284" role="img" aria-label="Top row in amber: a personal access token with no expiry reaches an organisation admin account, which reaches every repository, every CI secret and every deploy pipeline. Bottom row in teal: a short-lived app token reaches one repository with read-only access.">
    <defs><marker id="idn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="40" width="180" height="56" rx="8" /><text x="90" y="58.5">PAT, no expiry</text><text x="90" y="77.5">all repos</text></g>
    <g class="node node--muted"><rect x="230" y="40" width="190" height="56" rx="8" /><text x="325" y="58.5">SCM account</text><text x="325" y="77.5">admin everywhere</text></g>
    <path class="edge" d="M180 68 L230 68" marker-end="url(#idn-head)" />
    <g class="node node--muted"><rect x="480" y="0" width="280" height="38" rx="8" /><text x="620" y="19">every repository</text></g>
    <path class="edge" d="M420 68 L450 68 L450 19 L480 19" marker-end="url(#idn-head)" />
    <g class="node node--muted"><rect x="480" y="46" width="280" height="38" rx="8" /><text x="620" y="65">every CI secret</text></g>
    <path class="edge" d="M420 68 L450 68 L450 65 L480 65" marker-end="url(#idn-head)" />
    <g class="node node--muted"><rect x="480" y="92" width="280" height="38" rx="8" /><text x="620" y="111">every deploy pipeline</text></g>
    <path class="edge" d="M420 68 L450 68 L450 111 L480 111" marker-end="url(#idn-head)" />
    <g class="node node--ok"><rect x="0" y="190" width="180" height="56" rx="8" /><text x="90" y="208.5">app token</text><text x="90" y="227.5">1 repo, 1 hour</text></g>
    <g class="node node--ok"><rect x="230" y="190" width="190" height="56" rx="8" /><text x="325" y="218">that repo only</text></g>
    <g class="node node--ok"><rect x="480" y="190" width="280" height="56" rx="8" /><text x="620" y="208.5">contents: read</text><text x="620" y="227.5">no secrets, no deploy</text></g>
    <path class="edge" d="M180 218 L230 218" marker-end="url(#idn-head)" />
    <path class="edge" d="M420 218 L480 218" marker-end="url(#idn-head)" />
  </svg>
  <figcaption>The same stolen token, two different blast radii</figcaption>
</figure>

OWASP lists the kinds of identity that cause the trouble. The right column is what to do.

| Kind of identity | The problem | What to do |
|---|---|---|
| Over-permissive | everyone is admin "to be flexible"; tokens have every scope | least privilege per repo and per job; compare permissions granted with permissions used |
| Stale | the leaver, the finished contractor, the old bot still have access | deprovision automatically; disable after a fixed idle period |
| Local | accounts made directly in a system, outside the identity provider | single sign-on for everything; no local accounts except one monitored break-glass account |
| External | personal e-mail addresses, outside collaborators | only company-managed identities; collaborators get an expiry date |
| Self-registered | anyone with an e-mail domain can sign up, with default rights | disable self-registration; default role = none |
| Shared | one "ci-bot" login used by people and jobs | one identity per job or purpose, so logs mean something |

Two cases from the OWASP list are worth remembering because they are so plain. A Stack Overflow CI server (TeamCity) was entered in 2019 and the attacker got administrator rights because **new self-registered accounts were given admin**. A Mercedes-Benz GitLab server leaked source code because **anyone could register an account** on an internet-facing instance.

## Tokens are identities too

Most pipeline compromises use a token, not a password. Treat each token as an account that never logs in through SSO and never gets MFA.

| Instead of | Use |
|---|---|
| a personal access token of an admin, stored as a CI secret | a **GitHub App** installation token (short-lived, scoped to chosen repositories and permissions) or a GitLab project or group **access token** with an expiry |
| one all-powerful bot user | one app or service account per pipeline purpose |
| a deploy key with write access everywhere | a read-only deploy key per repository |
| cloud keys stored in CI | short-lived credentials from OIDC (the Securing pipelines section) |
| tokens with no end date | tokens that expire, and a list of who owns each |

```yaml
{% raw %}# vulnerable: an admin's personal token, valid forever, in a repository secret
- uses: some/release-action@<full-40-char-commit-sha>
  with:
    token: ${{ secrets.ADMIN_PAT }}{% endraw %}
```

```yaml
{% raw %}# better: mint a token for this job only, limited to one repository
- id: app
  uses: actions/create-github-app-token@<full-40-char-commit-sha>   # check the README for the current inputs
  with:
    app-id: ${{ vars.RELEASE_APP_ID }}
    private-key: ${{ secrets.RELEASE_APP_KEY }}
    repositories: my-service
    permission-contents: write
- uses: some/release-action@<full-40-char-commit-sha>
  with:
    token: ${{ steps.app.outputs.token }}{% endraw %}
```

> **Note:** an app's private key is still a secret that can be stolen. The gain is that what it mints is short-lived and narrow, the app has an audit trail, and you can restrict where it is installed.

## A routine that keeps the list short

Identity risk grows by itself. Put a recurring job on the calendar:

1. **Inventory.** Export every user, group, token, key, OAuth app and service account from SCM, CI and registry. Record the identity provider, the permissions granted, the permissions used and the owner.
2. **Remove.** Anything unused for a set period goes. Anything with no owner goes.
3. **Shrink.** Replace admin roles with the smallest role that fits, and organisation-wide scopes with per-repository ones.
4. **Federate.** Move local accounts behind the identity provider, with automatic deprovisioning when someone leaves.
5. **Alert.** New admin, new token with write scope, new self-registered user, new outside collaborator: each sends a message to someone.

> **Key idea:** every account and token in the delivery system is an entry point, so keep few of them, give each the smallest scope and an owner, make them expire, and remove them automatically when the person or the job is gone.
