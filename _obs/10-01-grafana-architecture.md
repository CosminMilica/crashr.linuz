---
title: "Architecture"
order: 1
level: grafana
summary: "What the Grafana server does, how data sources, plugins, organizations and folders fit together, and what Grafana 13 changed."
topics: ["Grafana", "data sources", "plugins", "Grafana 13"]
takeaways:
  - "Grafana stores nothing you measure; it forwards queries to data sources and draws the answer."
  - "Its own database (SQLite by default, PostgreSQL or MySQL for several replicas) holds dashboards, users and alert state."
  - "In proxy mode the server holds the data source credentials, so users never see them."
  - "Set the Prometheus data source scrape interval to your real one, or `$__rate_interval` picks steps that are too small."
  - "A folder is the unit for permissions; keep provisioning files in Git so you can rebuild an instance in minutes."
---

Grafana stores nothing you measure. It asks other systems for data and draws the answer. That one idea explains most of its design.

<figure class="flow" style="--w: 497px">
  <svg viewBox="-2 -2 497 186" role="img" aria-label="A browser sends queries to the Grafana server, which proxies them to Prometheus, Loki and Tempo and keeps dashboards, users and folders in its own database.">
    <defs><marker id="o1001-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="71" width="91" height="40" rx="8" /><text x="46.5" y="91">Browser</text></g>
    <g class="node node--ok"><rect x="156" y="71" width="154" height="40" rx="8" /><text x="233" y="91">Grafana server</text></g>
    <g class="node node--proc"><rect x="374" y="1" width="118" height="40" rx="8" /><text x="433" y="21">Prometheus</text></g>
    <g class="node node--proc"><rect x="374" y="71" width="118" height="40" rx="8" /><text x="433" y="91">Loki</text></g>
    <g class="node node--proc"><rect x="374" y="141" width="118" height="40" rx="8" /><text x="433" y="161">Tempo</text></g>
    <g class="node node--muted"><rect x="156" y="141" width="154" height="40" rx="8" /><text x="233" y="161">SQL database</text></g>
    <path class="edge" d="M92 91H156" marker-end="url(#o1001-arrow)" />
    <text class="edge-label" x="124" y="83">HTTPS</text>
    <path class="edge" d="M310 91H342V21H374" marker-end="url(#o1001-arrow)" />
    <path class="edge" d="M310 91H374" marker-end="url(#o1001-arrow)" />
    <path class="edge" d="M310 91H342V161H374" marker-end="url(#o1001-arrow)" />
    <path class="edge" d="M233 111V141" marker-end="url(#o1001-arrow)" />
    <text class="edge-label" x="241" y="126" style="text-anchor:start">state</text>
  </svg>
  <figcaption>The browser never talks to the data sources: the Grafana server does</figcaption>
</figure>

## The moving parts

| Part | What it does |
|---|---|
| **Server** | One Go binary: web UI, HTTP API, query proxy, alert rule scheduler |
| **Database** | Holds dashboards, folders, users, teams, data source settings and alert state. SQLite by default; use PostgreSQL or MySQL when you run more than one replica |
| **Data sources** | Connections to where the data lives: Prometheus, Loki, Tempo, SQL, cloud APIs |
| **Plugins** | Extra data sources, panels and apps loaded by the server |

The browser sends a query to the server, and the server forwards it to the data source with the credentials stored in Grafana. Users never see those credentials. This is the **proxy** access mode (called Server in the UI) and it is the right choice almost always.

## Data sources

A data source is a named, typed connection. Open **Connections > Data sources**, or provision it from a file (see [dashboards as code]({{ site.baseurl }}{% link _obs/10-06-dashboards-as-code.md %})).

- Only organization admins add or remove them.
- One is marked default and is pre-selected for new panels, Explore and alert rules.
- Each type brings its own query editor and its own query language: PromQL for [Prometheus]({{ site.baseurl }}{% link _obs/07-01-prometheus-architecture.md %}), LogQL for Loki, TraceQL for Tempo ([section 11]({{ site.baseurl }}{% link _obs/11-03-logql.md %})).
- Three special ones are built in: **Grafana** (internal data such as annotations), **Mixed** (queries to several sources in one panel) and **Dashboard** (reuse the result of another panel).

> **Note:** the Prometheus data source has a *scrape interval* setting. Grafana's default is 15s, Prometheus' own default is 1m. Set it to your real scrape interval, or `$__interval` and `$__rate_interval` will pick steps that are too small.

## Plugins

| Type | Adds | Example |
|---|---|---|
| Data source | a new backend to query | Prometheus, Loki, CloudWatch |
| Panel | a new visualization | a diagram panel from the catalog |
| App | pages, dashboards and data sources bundled | the Drilldown apps for metrics, logs and traces |

Core data sources and panels ship inside the image. Others come from the plugin catalog; in containers, pin them in the server configuration (see the plugin management docs) so that every replica has the same set.

## Organizations, folders, dashboards

- An **organization** is a hard boundary: its own dashboards, data sources, users and roles. Most teams run one.
- A **folder** groups dashboards and alert rules and is the unit you attach permissions to ([access control]({{ site.baseurl }}{% link _obs/10-08-access-control.md %})).
- A **dashboard** belongs to one folder. Folders can nest.
- A **server admin** manages the whole instance (users, organizations, settings); it is a different role from an organization admin.

## What Grafana 13 changed

Version 13.0 shipped in 2026; this course uses 13.4.

| Area | Status in 13.x |
|---|---|
| Dynamic dashboards (new layout engine, new schema) | on by default, existing dashboards migrate when opened |
| Git Sync for dashboards and folders | generally available |
| Revamped gauge, visualization suggestions | generally available |
| Ad hoc filters renamed **Filters**; in 13.1 also **Filter and Group by** for Prometheus and Loki | see [variables]({{ site.baseurl }}{% link _obs/10-03-variables.md %}) |
| Section-level variables, panel styles, annotation clustering | public preview, check the docs before relying on them |
| Saved queries | Enterprise and Cloud only |
| Grafana Assistant | public preview, also for self-managed through a Cloud account |

> **Note:** read the breaking-changes list of a release before you upgrade, and keep the provisioning files in Git so that you can rebuild an instance in minutes.

> **Key idea:** Grafana is a stateless-looking front end over your data sources plus one small database for its own state, so keep credentials in the data source, structure in folders, and everything else in Git.
