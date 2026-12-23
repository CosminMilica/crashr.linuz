---
title: "Expand & contract"
order: 7
level: upgrades-and-migrations
summary: "Changing a schema in steps that every running application version survives: expand, backfill in batches, switch, contract; the batch loops run on both engines, migration tools, and the rollback plan for each step."
topics: ["expand/contract", "batched backfill", "Flyway", "rollback"]
takeaways:
  - "Split a breaking schema change into expand, migrate, switch and contract, so the database works for the old and the new application at every step."
  - "Backfill in batches of about 100,000 rows with a commit after each, so locks and replication lag stay small."
  - "Add the column nullable first; make it `NOT NULL` only after the backfill and after the application writes it."
  - "Keep each migration small and in version control; tools like Flyway and Liquibase record which ones already ran."
  - "Every step needs a rollback: expand and switch are reversible, contract is not, so it comes last and later."
---

## Why one ALTER is not enough

Deployments are rolling: for a few minutes (sometimes days, with a canary or a mobile app) version 1 and version 2 of the application run against the same database ([Deployments]({{ site.baseurl }}{% link _cicd/12-05-deployments.md %}) makes the same point for pods). A schema change that renames a column or adds a required one cannot be both what version 1 expects and what version 2 expects. The **expand and contract** pattern solves it by splitting the change into steps that are each compatible with both.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 226" role="img" aria-label="Four phases of expand and contract. Phase 1, expand: add the new nullable column, the old application still works. Phase 2, migrate: deploy the application that writes both, then backfill old rows in batches. Phase 3, switch: add the not null rule and read from the new column. Phase 4, contract: later, drop the old column after nothing uses it. Phases 1 to 3 can be undone; phase 4 cannot.">
    <defs><marker id="b1707-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="2" y="2" width="170" height="40" rx="8" /><text x="87" y="22">1 expand</text></g>
    <g class="node node--proc"><rect x="212" y="2" width="170" height="40" rx="8" /><text x="297" y="22">2 migrate</text></g>
    <g class="node node--ok"><rect x="422" y="2" width="170" height="40" rx="8" /><text x="507" y="22">3 switch</text></g>
    <g class="node node--call"><rect x="632" y="2" width="128" height="40" rx="8" /><text x="696" y="22">4 contract</text></g>
    <path class="edge" d="M172 22H210" marker-end="url(#b1707-head)" />
    <path class="edge" d="M382 22H420" marker-end="url(#b1707-head)" />
    <path class="edge" d="M592 22H630" marker-end="url(#b1707-head)" />
    <g class="node node--muted"><rect x="2" y="62" width="170" height="74" rx="8" /><text x="87" y="80">ADD COLUMN</text><text x="87" y="100">nullable,</text><text x="87" y="120">no default</text></g>
    <g class="node node--muted"><rect x="212" y="62" width="170" height="74" rx="8" /><text x="297" y="80">app writes both</text><text x="297" y="100">batched</text><text x="297" y="120">backfill</text></g>
    <g class="node node--muted"><rect x="422" y="62" width="170" height="74" rx="8" /><text x="507" y="80">NOT NULL</text><text x="507" y="100">app reads</text><text x="507" y="120">new column</text></g>
    <g class="node node--muted"><rect x="632" y="62" width="128" height="74" rx="8" /><text x="696" y="80">DROP</text><text x="696" y="100">old column</text><text x="696" y="120">weeks later</text></g>
    <text class="edge-label" x="297" y="176">each step is a separate deploy</text>
    <text class="edge-label" x="297" y="206">steps 1 to 3 can be reversed</text>
    <text class="edge-label" x="660" y="206">step 4 cannot</text>
  </svg>
  <figcaption>Every box is its own migration and its own release; the old and the new application both work between any two of them</figcaption>
</figure>

For the running example, suppose the shop adds an order `note` that must always exist:

| Phase | Schema change | Application | Safe to undo |
|---|---|---|---|
| 1 Expand | `ALTER TABLE orders ADD COLUMN note text` (nullable, no default) | unchanged, ignores it | `DROP COLUMN` |
| 2 Migrate | none, then the batch backfill below | new release writes `note` on every insert and update | stop writing it |
| 3 Switch | rule: `NOT NULL` (`NOT VALID` then `VALIDATE` in PostgreSQL, `INPLACE` in MySQL) | reads `note` | drop the rule |
| 4 Contract | `DROP COLUMN` of whatever the change replaced | no longer mentions the old column | **no**: restore from backup |

The same shape fits renaming a column (add the new name, copy, switch, drop the old), splitting a table, and changing a type. While two copies of a value exist, keep them equal either in the application (writes both) or with a trigger that you drop at the end.

## Backfill in batches

An `UPDATE orders SET note = ''` over a million rows is one transaction: one giant set of locked rows, a pile of dead row versions (PostgreSQL) or undo (MySQL), and a replica that receives it as one event and lags by the time it takes. Cut it into batches by primary key range and commit after each. In PostgreSQL a `DO` block can commit inside the loop when it is run at top level:

```
DO $$
DECLARE
  lo bigint := 0;
  hi bigint;
  n  bigint;
BEGIN
  SELECT max(id) INTO hi FROM orders;
  WHILE lo < hi LOOP
    UPDATE orders SET note = '' WHERE id > lo AND id <= lo + 100000 AND note IS NULL;
    GET DIAGNOSTICS n = ROW_COUNT;
    RAISE NOTICE 'ids % to %: % rows', lo + 1, lo + 100000, n;
    COMMIT;
    lo := lo + 100000;
  END WHILE;
END $$;
```

```
NOTICE:  ids 1 to 100000: 100000 rows
NOTICE:  ids 100001 to 200000: 100000 rows
...
NOTICE:  ids 1000001 to 1100000: 22 rows
DO
Time: 1981.776 ms (00:01.982)
```

MySQL runs each statement in autocommit mode, so a stored procedure with a loop does the same without any extra command:

```
DELIMITER //
CREATE PROCEDURE backfill_note()
BEGIN
  DECLARE lo BIGINT DEFAULT 0;
  DECLARE hi BIGINT;
  SELECT MAX(id) INTO hi FROM orders;
  WHILE lo < hi DO
    UPDATE orders SET note = '' WHERE id > lo AND id <= lo + 100000 AND note IS NULL;
    SELECT lo + 1 AS from_id, lo + 100000 AS to_id, ROW_COUNT() AS updated;
    SET lo = lo + 100000;
  END WHILE;
END//
DELIMITER ;
CALL backfill_note();
```
```
+---------+--------+---------+
| from_id | to_id  | updated |
+---------+--------+---------+
|       1 | 100000 |  100000 |
+---------+--------+---------+
...
```

Rules for a backfill that behaves:

- **Range by primary key**, never by `OFFSET`; each batch is then an index range scan.
- **Make it restartable**: the `note IS NULL` condition means a second run only touches what is left.
- **Pause when replicas lag.** In production add `pg_sleep(0.1)` or `SELECT SLEEP(0.1)` between batches and check the lag (the Replication section) every few batches.
- **Run it off-peak** and do not hold the whole job inside one transaction.
- **Verify** with `SELECT count(*) FROM orders WHERE note IS NULL` before phase 3. In MySQL the `NOT NULL` change then finished in under a second on the million rows with writes still allowed (`MODIFY note VARCHAR(100) NOT NULL, ALGORITHM=INPLACE, LOCK=NONE`).

Drop the helper afterwards (`DROP PROCEDURE backfill_note`).

## Contract: the part you do last

Dropping the old column is cheap (in PostgreSQL the column is only marked as dropped, in MySQL it is an `INSTANT` change) but irreversible, so it gets the longest delay. Before you do it, look for evidence that nothing reads or writes the column: the application release is fully deployed (no old pods, no old mobile clients), the query statistics show no use of it (the Monitoring section's statement views), and a backup from before exists. Then drop it with the timeout wrapper. Do the same for old indexes and tables, which are covered by the unused-index checks in the Indexes section.

## Migration tools

Do not run schema changes by hand on production. A migration tool keeps them in version control, in order, and applies each exactly once to every environment.

| Tool | A migration is | Records what ran in |
|---|---|---|
| Flyway | a SQL file named by version, like `V7__add_order_note.sql` | the `flyway_schema_history` table |
| Liquibase | a change set in an XML, YAML or SQL changelog | the `DATABASECHANGELOG` table |
| framework migrations (Rails, Django, Laravel, Alembic, Prisma and others) | a file in the application repository | a table in your database |

They all work the same way: on start-up or in the pipeline, the tool compares the table of applied migrations with the files and runs the missing ones. What they do not do is judge safety. A generated `ALTER TABLE ... ADD COLUMN ... NOT NULL DEFAULT random()` runs as written. Put a **review step** in the pipeline that checks every migration against the rules in this section: lock timeout, one risky statement per migration, `CONCURRENTLY`, `NOT VALID`, explicit `ALGORITHM`. Run migrations with a dedicated account that owns the schema, not with the application user (the Users and access section builds that set).

## A rollback plan per step

Write the rollback beside each migration, before you run it:

| Step | If it goes wrong | How |
|---|---|---|
| expand | remove the new column | `DROP COLUMN` (nothing uses it yet) |
| backfill | stop the job | it is restartable; values already written are harmless |
| switch | drop the new rule, deploy the previous release | `DROP CONSTRAINT`, `DROP CHECK` or `MODIFY ... NULL` |
| contract | none | restore the backup taken before; do it only when sure |

Prefer **rolling forward**: a quick follow-up migration that fixes the problem is usually safer than an undo that has never been tested. In either case, test the migration and its rollback against a restored copy of production first, as for a version upgrade.

> **Key idea:** Make the database compatible with both application versions at every step: add nullable, backfill in committed batches, tighten, and only much later drop the old column. The irreversible step goes last.
