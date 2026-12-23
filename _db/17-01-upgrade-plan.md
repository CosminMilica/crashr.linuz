---
title: "Upgrade plan"
order: 1
level: upgrades-and-migrations
summary: "Minor and major upgrades in PostgreSQL and MySQL, the three ways to move to a new major version, what rollback really means, and the checklist that comes before any method."
topics: ["minor upgrade", "major upgrade", "rollback", "upgrade paths"]
takeaways:
  - "A minor upgrade swaps binaries and restarts; a major upgrade changes the catalogs, so it needs a procedure."
  - "There are three methods: in place on the existing data, logical dump and load, and replication to a new server."
  - "Downgrading MySQL 8.4 to 8.3, or to an earlier 8.4 release, is not supported: your rollback is a backup taken before."
  - "MySQL cannot skip an LTS series (5.7 goes to 8.0 first, then to 8.4); PostgreSQL may jump several majors."
  - "Rehearse on a restored copy of production, and write the rollback decision point down before the window starts."
---

## Two sizes of upgrade

Every database upgrade is one of two kinds, and the work differs by an order of magnitude. The support calendars and the vendors' release models are in the Installing section ([Versions]({{ site.baseurl }}{% link _db/05-01-versions.md %})); this section is about the move itself.

| | Minor | Major |
|---|---|---|
| PostgreSQL | `19.0` to `19.1`: stop, replace the binaries, start | `18` to `19`: new catalogs, a new data directory |
| MySQL | inside a series, `8.4.12` to `8.4.13` | `8.0` to `8.4`, or `8.4` to the next LTS |
| Data files | unchanged | PostgreSQL rewrites the system catalogs; MySQL upgrades its data dictionary and system schemas |
| Downtime | a restart | minutes with in-place tools, near zero with replication |
| Risk | very low: fixes only | removed features, new defaults, changed behavior |

Do minor releases often, without ceremony: they only carry fixes. This section is about the major ones.

## Three ways to a new major version

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 262" role="img" aria-label="Three upgrade methods. In place: stop the old server, run the upgrade tool or start the new binaries on the same data, start the new server; downtime is minutes. Logical dump and load: dump the old server, load into a new empty server; downtime lasts as long as the copy. Replication: build a new server that follows the old one, then switch clients over; downtime is seconds.">
    <defs><marker id="b1701-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="2" y="16" style="text-anchor:start">in place</text>
    <g class="node node--proc"><rect x="150" y="2" width="170" height="30" rx="6" /><text x="235" y="17">stop old server</text></g>
    <g class="node node--proc"><rect x="360" y="2" width="200" height="30" rx="6" /><text x="460" y="17">pg_upgrade / mysqld</text></g>
    <g class="node node--ok"><rect x="600" y="2" width="150" height="30" rx="6" /><text x="675" y="17">start new</text></g>
    <path class="edge" d="M320 17H358" marker-end="url(#b1701-head)" />
    <path class="edge" d="M560 17H598" marker-end="url(#b1701-head)" />
    <text class="edge-label" x="2" y="106" style="text-anchor:start">logical</text>
    <g class="node node--proc"><rect x="150" y="92" width="170" height="30" rx="6" /><text x="235" y="107">dump old</text></g>
    <g class="node node--proc"><rect x="360" y="92" width="200" height="30" rx="6" /><text x="460" y="107">load into new</text></g>
    <g class="node node--ok"><rect x="600" y="92" width="150" height="30" rx="6" /><text x="675" y="107">point clients</text></g>
    <path class="edge" d="M320 107H358" marker-end="url(#b1701-head)" />
    <path class="edge" d="M560 107H598" marker-end="url(#b1701-head)" />
    <text class="edge-label" x="2" y="196" style="text-anchor:start">replication</text>
    <g class="node node--proc"><rect x="150" y="182" width="170" height="30" rx="6" /><text x="235" y="197">new follows old</text></g>
    <g class="node node--call"><rect x="360" y="182" width="200" height="30" rx="6" /><text x="460" y="197">stop writes, wait</text></g>
    <g class="node node--ok"><rect x="600" y="182" width="150" height="30" rx="6" /><text x="675" y="197">switch over</text></g>
    <path class="edge" d="M320 197H358" marker-end="url(#b1701-head)" />
    <path class="edge" d="M560 197H598" marker-end="url(#b1701-head)" />
    <text class="edge-label" x="235" y="248">minutes</text>
    <text class="edge-label" x="460" y="248">copy time</text>
    <text class="edge-label" x="675" y="248">seconds</text>
  </svg>
  <figcaption>Downtime is the main thing that separates the methods: minutes, the length of the copy, or seconds</figcaption>
</figure>

| Method | PostgreSQL | MySQL | Downtime | Old server afterwards | Pick it when |
|---|---|---|---|---|---|
| **In place** | `pg_upgrade` | start the new binaries on the old data directory | minutes, or seconds of file work with `--link` | PostgreSQL copy mode keeps it; MySQL cannot go back | the normal case: one server, a maintenance window |
| **Logical** | `pg_dump` and `pg_restore` | `mysqldump` or MySQL Shell dump and load | as long as dump plus load | untouched | small databases, or a change of platform or encoding |
| **Replication** | logical replication to a new server | a replica on the new version, then a switchover | seconds | untouched until you remove it | large databases and a near-zero downtime target |

The next lessons run each of them for real. The default for a server of ordinary size is the first row.

## Which versions you may jump

PostgreSQL can upgrade from one major to any later one in a single step, and you should still read the release notes of every major in between, in particular their "Migration" sections. MySQL is stricter: the upgrade paths allow one LTS series to the next, an Innovation release before the next LTS, and nothing that skips an LTS series. So 8.0 goes to 8.4 directly, while 5.7 must pass through 8.0 first. Between Innovation and LTS the rule is that you may not jump over the next LTS.

## Rollback is a decision, not a hope

Decide before the window what "undo" means for the method you chose:

| Method | What you can go back to | The point of no return |
|---|---|---|
| `pg_upgrade --copy` (default) | the old data directory, untouched | never, as long as you keep it |
| `pg_upgrade --link` or `--swap` | the old directory, until the new server has started (link) or the file move has begun (swap) | the first start of the new server |
| MySQL in place | only a backup: downgrade is not supported | the first start of the new server |
| Logical or replication | the old server, as it was | the moment clients write to the new one |

After the point of no return, anything written on the new server is lost if you go back, so the rollback is either "before it" or "restore a backup and replay what you can". Write down who decides, and by what time.

## The checklist

1. **Back up** and prove the backup restores (the Backups section). For MySQL the backup must include the `mysql` system schema.
2. **Read** the release notes for removed features and changed defaults.
3. **Rehearse** on a restored copy of production, with the same extensions, the same configuration files and a realistic data size. The timing from the rehearsal is your window.
4. **Run the checkers**: `pg_upgrade --check` for PostgreSQL, the MySQL Shell upgrade checker for MySQL.
5. **Test the application** against the new version, including its drivers and the slowest queries (the Query plans section explains why plans can change).
6. **Upgrade the extras**: monitoring exporters, backup tools, pooler and client libraries must support the new version before you move.
7. **Run it**, check the result with the counts and checks you prepared, and only then re-open traffic.
8. **Afterwards**: gather fresh statistics, watch the logs, keep the old copy for a few days, then delete it.

Applications deployed in a rolling fashion run two versions at once, and so does a database change: see [Deployments]({{ site.baseurl }}{% link _cicd/12-05-deployments.md %}) for the same rule on the application side, and the last lessons of this section for how to keep schema changes compatible with it.

> **Note:** Never test an upgrade only on an empty database. The catalog work is fast, but extensions, collations, removed data types and statistics behave differently on real data.

> **Key idea:** A major upgrade is a procedure with a rehearsed timing and a written rollback decision. Pick the method by the downtime you can afford: in place for minutes, replication for seconds.
