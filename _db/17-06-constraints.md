---
title: "Constraints online"
order: 6
level: upgrades-and-migrations
summary: "Adding CHECK, NOT NULL and foreign key rules to a big live table: NOT VALID then VALIDATE in PostgreSQL, measured with two sessions, and what MySQL offers instead."
topics: ["NOT VALID", "VALIDATE CONSTRAINT", "SET NOT NULL", "NOT ENFORCED"]
takeaways:
  - "A plain `ADD CONSTRAINT ... CHECK` holds `ACCESS EXCLUSIVE` while it scans the table: an insert waited 3.5 s behind it."
  - "`ADD CONSTRAINT ... NOT VALID` returns in about a millisecond and still checks every new row from then on."
  - "`VALIDATE CONSTRAINT` scans the old rows under `SHARE UPDATE EXCLUSIVE`, which lets reads and writes continue."
  - "Since PostgreSQL 18 `ADD CONSTRAINT ... NOT NULL col NOT VALID` plus `VALIDATE` replaces the long `SET NOT NULL` scan."
  - "MySQL has no cheap validation: turning a CHECK to `ENFORCED` is a table copy that blocked a writer for 1.4 s on a million rows."
---

## Rules cost a scan

A constraint that is added to an existing table must be true for the rows that are already in it, so the server has to read them all. The question is what everybody else may do during the scan. In PostgreSQL the answer is under your control, and it is the single most useful trick in this section.

| Statement (PostgreSQL) | Lock held during the scan | Writers wait? |
|---|---|---|
| `ADD CONSTRAINT ... CHECK (...)` | `ACCESS EXCLUSIVE` | yes, and readers too |
| `ADD CONSTRAINT ... FOREIGN KEY` | `SHARE ROW EXCLUSIVE` on both tables | writers wait |
| `ALTER COLUMN ... SET NOT NULL` | `ACCESS EXCLUSIVE` | yes, unless a proving constraint exists |
| `ADD CONSTRAINT ... NOT VALID` | a very short exclusive lock, no scan | no |
| `VALIDATE CONSTRAINT` | `SHARE UPDATE EXCLUSIVE` (plus `ROW SHARE` on a referenced table) | no |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="Two ways to add a CHECK constraint. Direct: one long step that holds an exclusive lock while the table is scanned, so writes wait the whole time. In two steps: a short NOT VALID step with a brief lock, then a long VALIDATE step during which reads and writes continue, while new rows are already checked.">
    <text class="edge-label" x="2" y="16" style="text-anchor:start">direct</text>
    <g class="node node--call"><rect x="130" y="2" width="620" height="30" rx="6" /><text x="440" y="17">ADD CONSTRAINT: scan under ACCESS EXCLUSIVE, writes wait</text></g>
    <text class="edge-label" x="2" y="106" style="text-anchor:start">two steps</text>
    <g class="node node--proc"><rect x="130" y="92" width="116" height="30" rx="6" /><text x="188" y="107">NOT VALID</text></g>
    <g class="node node--ok"><rect x="254" y="92" width="496" height="30" rx="6" /><text x="502" y="107">VALIDATE: scan, writes go on</text></g>
    <text class="edge-label" x="190" y="146">1 ms</text>
    <text class="edge-label" x="500" y="146">as long as the scan takes, nobody waits</text>
    <text class="edge-label" x="440" y="176">new rows are checked from the end of step 1</text>
  </svg>
  <figcaption>The scan is the same, but the long part no longer blocks anybody</figcaption>
</figure>

## Measuring the block

The `orders` table had a million rows. A migration session added a `currency` column (the last lesson) and then a rule for it. To make the scan time visible and repeatable, the session held the statement's locks for five seconds by staying in the transaction (`pg_sleep(5)` before `COMMIT`), which is what a slow scan would do, and a second session tried to insert one row.

**Direct:**

```
-- session A
BEGIN;
ALTER TABLE orders ADD CONSTRAINT orders_currency_chk CHECK (currency IN ('EUR', 'USD', 'RON'));
SELECT mode FROM pg_locks WHERE relation = 'orders'::regclass AND pid = pg_backend_pid() AND mode LIKE '%Exclusive%';
        mode         
---------------------
 AccessExclusiveLock
SELECT pg_sleep(5);
COMMIT;

-- session B, 1.5 s later
shop=# \timing on
shop=# INSERT INTO orders (customer_id, status, ordered_at) VALUES (2, 'new', now());
INSERT 0 1
Time: 3526.657 ms (00:03.527)
```

The insert waited until A committed. **In two steps:**

```
shop=# ALTER TABLE orders ADD CONSTRAINT orders_currency_chk
shop-#   CHECK (currency IN ('EUR', 'USD', 'RON')) NOT VALID;
ALTER TABLE
Time: 0.803 ms

-- session A
BEGIN;
ALTER TABLE orders VALIDATE CONSTRAINT orders_currency_chk;
SELECT mode FROM pg_locks WHERE relation = 'orders'::regclass AND pid = pg_backend_pid() AND mode LIKE '%Exclusive%';
           mode           
--------------------------
 ShareUpdateExclusiveLock
SELECT pg_sleep(5);
COMMIT;

-- session B, 1.5 s later
INSERT 0 1
Time: 0.788 ms
```

Same constraint, same five seconds of "scan", and the insert took under a millisecond. The `NOT VALID` constraint is already enforced for new and updated rows, which you can prove right away:

```
shop=# INSERT INTO orders (customer_id, status, ordered_at, currency) VALUES (2, 'new', now(), 'GBP');
ERROR:  new row for relation "orders" violates check constraint "orders_currency_chk"
```

Old rows are the only thing not yet verified, and `pg_constraint.convalidated` tells you the state (`f` until `VALIDATE CONSTRAINT` succeeds). If the validation finds a bad old row it fails and the constraint stays `NOT VALID`; fix the data and run it again. That makes the pair useful even when you expect violations.

Foreign keys follow the same pattern: `ADD CONSTRAINT ... FOREIGN KEY ... NOT VALID`, then `VALIDATE CONSTRAINT`. The first step still needs a short `SHARE ROW EXCLUSIVE` lock on both tables, so put it in the timeout wrapper from the last lesson.

## Making a column NOT NULL

A plain `SET NOT NULL` scans the table under an exclusive lock. Asking for debug messages shows the scan (this was 186 ms on a million rows, and grows with the table):

```
shop=# SET client_min_messages = debug1;
shop=# ALTER TABLE orders ALTER COLUMN note SET NOT NULL;
DEBUG:  verifying table "orders"
ALTER TABLE
Time: 185.965 ms
```

On PostgreSQL 18 and later, give the rule the same two steps. The not-null rule can itself be `NOT VALID`:

```
shop=# ALTER TABLE orders ADD CONSTRAINT orders_note_nn NOT NULL note NOT VALID;
ALTER TABLE
shop=# ALTER TABLE orders VALIDATE CONSTRAINT orders_note_nn;
ERROR:  column "note" of relation "orders" contains null values
shop=# UPDATE orders SET note = '' WHERE id = 5;
shop=# ALTER TABLE orders VALIDATE CONSTRAINT orders_note_nn;
ALTER TABLE
```

(A row that was inserted while the rule was `NOT VALID` was refused at once, with the usual `violates not-null constraint` error, so no new nulls appear while you clean up.) For older servers, the same effect comes from a `CHECK (note IS NOT NULL) NOT VALID`, validated, followed by `SET NOT NULL`: the server sees the validated check and skips the scan.

```
DEBUG:  existing constraints on column "orders.note" are sufficient to prove that it does not contain nulls
ALTER TABLE
Time: 0.227 ms
```

## MySQL: no NOT VALID

MySQL has the clause `NOT ENFORCED` for `CHECK` constraints: the rule is stored but not applied. Creating it that way is instant, but switching it to `ENFORCED` later checks all rows, and that operation is a **table copy**, not an in-place change:

```
mysql> ALTER TABLE orders ADD CONSTRAINT orders_currency_chk CHECK (currency IN ('EUR','USD','RON')) NOT ENFORCED, ALGORITHM=INSTANT;
mysql> ALTER TABLE orders ALTER CHECK orders_currency_chk ENFORCED, ALGORITHM=INPLACE, LOCK=NONE;
ERROR 1845 (0A000): ALGORITHM=INPLACE is not supported for this operation. Try ALGORITHM=COPY.
```

Run with the default algorithm, it took 1.7 seconds on the million rows and held back one insert for 1.4 s (see the table in the previous lesson). The options for a big table are therefore limited:

| Goal | Practical route in MySQL |
|---|---|
| new CHECK on a big live table | check the data with a `SELECT ... WHERE NOT (rule)` first, then enforce in a quiet window, or on a replica that you then promote |
| `NULL` to `NOT NULL` | `MODIFY col ... NOT NULL, ALGORITHM=INPLACE, LOCK=NONE` (rebuild, but writes continue) after backfilling |
| new foreign key | `INPLACE` only with `foreign_key_checks = 0` for the session; otherwise `COPY`; check for orphans yourself first |
| application rule | enforce it in the application at the same time, so the database rule only confirms it |

> **Note:** Setting `foreign_key_checks = 0` to get the `INPLACE` path skips the check for the existing rows as well. Find the orphans with a `LEFT JOIN ... WHERE parent.id IS NULL` before you do it, because the constraint will then claim something that is not true.

> **Key idea:** In PostgreSQL add the rule `NOT VALID` (milliseconds, new rows checked) and `VALIDATE` it later while traffic continues. MySQL has no equivalent, so verify with a query first and pick a quiet moment.
