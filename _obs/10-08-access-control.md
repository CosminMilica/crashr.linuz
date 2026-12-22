---
title: "Access control"
order: 8
level: grafana
summary: "Organization roles, teams, folder permissions and service accounts: who may see, edit and automate what, and what needs Enterprise."
topics: ["roles", "teams", "folders", "service accounts"]
takeaways:
  - "The unit of access is the folder: give people the minimum basic role (usually Viewer) and folder permissions to teams."
  - "By default every Viewer can query every data source in the org, so a folder permission hides a dashboard, not the data."
  - "Automation uses service accounts with the lowest role and one expiring token per consumer."
  - "Custom roles and data source permissions need Enterprise or Cloud; otherwise isolate sensitive data in another org or instance."
  - "Use dashboard permissions only for exceptions."
---

Grafana holds credentials to your data sources and shows production data, so decide access on purpose. The unit of access is the **folder**.

<figure class="flow" style="--w: 716px">
  <svg viewBox="-2 -2 716 116" role="img" aria-label="People get access through their organization role, teams and folder permissions, while automation uses a service account with a token that calls the HTTP API.">
    <defs><marker id="o1008-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="163" height="40" rx="8" /><text x="82.5" y="21">User</text></g>
    <g class="node node--proc"><rect x="236" y="1" width="73" height="40" rx="8" /><text x="272.5" y="21">Team</text></g>
    <g class="node node--proc"><rect x="413" y="1" width="100" height="40" rx="8" /><text x="463" y="21">Folder</text></g>
    <g class="node node--ok"><rect x="593" y="1" width="118" height="40" rx="8" /><text x="652" y="21">Dashboards</text></g>
    <g class="node node--proc"><rect x="1" y="71" width="163" height="40" rx="8" /><text x="82.5" y="91">Service account</text></g>
    <g class="node node--proc"><rect x="236" y="71" width="73" height="40" rx="8" /><text x="272.5" y="91">Token</text></g>
    <g class="node node--ok"><rect x="413" y="71" width="100" height="40" rx="8" /><text x="463" y="91">HTTP API</text></g>
    <path class="edge" d="M164 21H236" marker-end="url(#o1008-arrow)" />
    <text class="edge-label" x="200" y="13">member</text>
    <path class="edge" d="M309 21H413" marker-end="url(#o1008-arrow)" />
    <text class="edge-label" x="361" y="13">permission</text>
    <path class="edge" d="M513 21H593" marker-end="url(#o1008-arrow)" />
    <text class="edge-label" x="553" y="13">inherit</text>
    <path class="edge" d="M164 91H236" marker-end="url(#o1008-arrow)" />
    <text class="edge-label" x="200" y="83">issues</text>
    <path class="edge" d="M309 91H413" marker-end="url(#o1008-arrow)" />
    <text class="edge-label" x="361" y="83">Bearer</text>
  </svg>
  <figcaption>People get roles and folder permissions; automation gets a service account</figcaption>
</figure>

## Roles

| Role | Scope | Can |
|---|---|---|
| **Server admin** | whole instance | manage users, organizations, global settings |
| **Org admin** | one organization | everything in the org: data sources, users, teams, plugins |
| **Editor** | org | create and edit dashboards, folders, alert rules, annotations |
| **Viewer** | org | view dashboards and query data sources; Explore needs Editor |
| **No basic role** | org | nothing until you add permissions |

Basic roles apply to the whole organization. By default every Viewer can query every data source of the org, so a data source is as exposed as the dashboards on it.

## Teams and folders

1. Create **teams** that match how people work (`checkout`, `platform`). Add people from your identity provider (OAuth, SAML, LDAP) so that membership follows the company.
2. Give the **organization** role the minimum: usually Viewer for everybody.
3. Give **folder permissions** to teams: View, Edit or Admin. A folder permission covers its dashboards, alert rules and subfolders.
4. Use a **dashboard permission** only for exceptions. A user who has the folder permission cannot also get a separate one on a dashboard inside it.

Typical layout:

| Folder | Team: platform | Team: checkout | Everybody |
|---|---|---|---|
| `Platform` | Admin | View | View |
| `Checkout` | Edit | Admin | View |
| `Shared templates` | Admin | View | View |

Anything that is provisioned from Git should be View for people and Edit for the sync or the CI account ([as code]({{ site.baseurl }}{% link _obs/10-06-dashboards-as-code.md %})).

## Service accounts

Automation must not use a person's password or the admin user. Use a **service account**: a non-human identity with a role, which can have several **tokens**.

- Create it in **Administration > Users and access > Service accounts**; name it by purpose: `ci-dashboards`, `gcx-sync`.
- Give the lowest role that works. Dashboards pushed from CI need Editor on one folder, not Admin.
- Make one token per consumer, with an expiry, so you can rotate or revoke one without breaking the others.
- Use the token as a bearer header:

```bash
curl -s -H "Authorization: Bearer $GRAFANA_TOKEN" \
  https://grafana.example.com/api/search?type=dash-db
```

Service accounts belong to one organization and cannot do instance-wide work such as creating organizations. They replace the old API keys.

## What needs Enterprise or Cloud

| Feature | Open source |
|---|---|
| Basic roles, teams, folder and dashboard permissions | yes |
| Service accounts and tokens | yes |
| **Role-based access control** with custom and fixed roles | Enterprise and Cloud |
| **Data source permissions** (who may query which source) | Enterprise and Cloud |
| Saved queries, reporting | Enterprise and Cloud |

Without data source permissions, put sensitive data in a separate organization, or in a separate Grafana instance.

> **Note:** a Viewer can still run any query on a data source they can reach, through the HTTP API. A folder permission hides a dashboard, not the data under it.

> **Key idea:** give people the least basic role, grant folder permissions to teams, give automation service accounts with narrow tokens, and treat data source access as a separate decision.
