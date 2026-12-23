---
title: "Slots & sync"
order: 3
level: replication
summary: "Keeping WAL for a standby that is away (slots, wal_keep_size, max_slot_wal_keep_size and the lost state) and making commits wait for it with synchronous_commit and synchronous_standby_names."
topics: ["replication slot", "max_slot_wal_keep_size", "synchronous_commit", "synchronous_standby_names"]
takeaways:
  - "A slot makes the primary keep WAL until the standby has it; `max_slot_wal_keep_size` caps that, at the price of a standby you must rebuild."
  - "`wal_status` in `pg_replication_slots` goes `reserved`, `extended`, `unreserved`, then `lost`; a lost slot cannot be reused."
  - "`synchronous_commit` has five levels: `off`, `local`, `on`, `remote_write` and `remote_apply`; only the last makes the standby show the data."
  - "With `synchronous_standby_names` set, a commit waits for the standby; if none answers, writes hang with `wait_event = SyncRep`."
  - "Use `ANY 1 (a, b)` with at least two standbys, so that losing one standby does not stop all writes."
---

## Keeping the WAL for a standby

The primary recycles WAL files once a checkpoint has made them unnecessary. A standby that is slow or off for a while may need files that are already gone. There are three ways to avoid that:

| Mechanism | What the primary does | Default | Risk |
|---|---|---|---|
| **replication slot** | keeps all WAL the slot's owner has not confirmed | none until you create one | an absent standby fills `pg_wal` without limit |
| `wal_keep_size` | keeps at least that much past WAL, for anyone | `0` (nothing extra) | too small for a long outage, too large wastes disk |
| **WAL archive** | the standby fetches missing files itself with `restore_command` | off | needs archiving set up (see the Backups section) |

Slots are the usual choice because they keep exactly what is needed. `pg_basebackup -C -S standby1` created one in the previous lesson. The danger of an abandoned slot filling the disk is shown in [Disk space]({{ site.baseurl }}{% link _db/09-08-disk-space.md %}); the fix is a cap.

## Capping a slot

`max_slot_wal_keep_size` limits how much WAL a slot may hold back. The default `-1` means no limit. Set it to what you can afford, below the free space of the `pg_wal` disk:

```
max_slot_wal_keep_size = 20GB
```

`pg_replication_slots` shows where each slot stands. The standby is up, with a cap of 64 MB:

```
postgres=# SELECT slot_name, active, wal_status, pg_size_pretty(safe_wal_size) AS safe,
postgres-#        pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS behind,
postgres-#        invalidation_reason
postgres-#   FROM pg_replication_slots;
 slot_name | active | wal_status | safe  | behind  | invalidation_reason 
-----------+--------+------------+-------+---------+---------------------
 standby1  | t      | reserved   | 69 MB | 0 bytes | 
(1 row)
```

Then the standby is stopped and about 100 MB of changes are written:

```
 slot_name | active | wal_status |  safe  | behind | invalidation_reason 
-----------+--------+------------+--------+--------+---------------------
 standby1  | f      | unreserved | -27 MB | 96 MB  | 
```

After more writes and a checkpoint, the primary gives up on the slot:

```
 slot_name | active | wal_status | safe | behind | invalidation_reason 
-----------+--------+------------+------+--------+---------------------
 standby1  | f      | lost       |      |        | wal_removed
```

| `wal_status` | Meaning |
|---|---|
| `reserved` | the WAL it needs is within `max_wal_size` |
| `extended` | beyond `max_wal_size`, but still kept because of the slot or `wal_keep_size` |
| `unreserved` | no longer guaranteed: the next checkpoint may remove files the standby needs |
| `lost` | some needed WAL is gone and the slot cannot be used again |

When the standby comes back it cannot continue:

```
FATAL:  could not start WAL streaming: ERROR:  can no longer access replication slot "standby1"
LOG:  waiting for WAL to become available at 0/04002000
```

The primary survived; the standby has to be rebuilt. Drop the dead slot, empty the standby's data directory and seed again (see [Streaming standby]({{ site.baseurl }}{% link _db/15-02-streaming-standby.md %})):

```
postgres=# SELECT pg_drop_replication_slot('standby1');
$ pg_basebackup -h pg-primary -U replicator -D /var/lib/postgresql/19/docker -R -X stream -C -S standby1
```

PostgreSQL 19 can also drop slots that nobody has used for a while: `idle_replication_slot_timeout` (default `0`, off) invalidates an inactive slot at the next checkpoint once the time has passed. Alert on `wal_status` and on the size of `pg_wal` long before either matters.

## Waiting for the standby

By default a commit does not wait for any standby. `synchronous_commit` decides how far the WAL must travel before `COMMIT` returns, and `synchronous_standby_names` says which standbys count.

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 150" role="img" aria-label="The path of a commit record: first flushed on the primary, then written on the standby, then flushed on the standby, then replayed on the standby. Under each step is the synchronous_commit level that returns to the client there: local, remote_write, on and remote_apply.">
    <defs><marker id="a1503-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="150" height="44" rx="8" /><text x="75" y="22">primary flush</text></g>
    <g class="node node--ok"><rect x="190" y="0" width="150" height="44" rx="8" /><text x="265" y="22">standby write</text></g>
    <g class="node node--ok"><rect x="380" y="0" width="150" height="44" rx="8" /><text x="455" y="22">standby flush</text></g>
    <g class="node node--ok"><rect x="570" y="0" width="150" height="44" rx="8" /><text x="645" y="22">standby replay</text></g>
    <path class="edge" d="M150 22H180" marker-end="url(#a1503-arrow)" />
    <path class="edge" d="M340 22H370" marker-end="url(#a1503-arrow)" />
    <path class="edge" d="M530 22H560" marker-end="url(#a1503-arrow)" />
    <path class="edge" d="M75 44V86" marker-end="url(#a1503-arrow)" />
    <path class="edge" d="M265 44V86" marker-end="url(#a1503-arrow)" />
    <path class="edge" d="M455 44V86" marker-end="url(#a1503-arrow)" />
    <path class="edge" d="M645 44V86" marker-end="url(#a1503-arrow)" />
    <g class="node node--call"><rect x="0" y="96" width="150" height="40" rx="8" /><text x="75" y="116">local</text></g>
    <g class="node node--call"><rect x="190" y="96" width="150" height="40" rx="8" /><text x="265" y="116">remote_write</text></g>
    <g class="node node--call"><rect x="380" y="96" width="150" height="40" rx="8" /><text x="455" y="116">on</text></g>
    <g class="node node--call"><rect x="570" y="96" width="150" height="40" rx="8" /><text x="645" y="116">remote_apply</text></g>
  </svg>
  <figcaption>Each level returns to the client one step further along the path; the setting is the amber box under the step</figcaption>
</figure>

| `synchronous_commit` | `COMMIT` returns when | If the primary is lost | Standby shows it |
|---|---|---|---|
| `off` | immediately, before even the local flush | the last moments may vanish, and the data stays consistent | later |
| `local` | the primary has flushed it | the standby may miss it | later |
| `remote_write` | the standby has written it to its operating system | safe unless the standby's operating system crashes at the same time | later |
| `on` (default) | the primary has flushed it, and a synchronous standby has too | safe against losing the primary | later |
| `remote_apply` | a synchronous standby has replayed it | same as `on` | yes |

The default `on` waits for the standby only when `synchronous_standby_names` is not empty. The setting can be changed per session or per transaction, so most of the work stays fast and the important commits wait.

`synchronous_standby_names` lists the standbys by `application_name`:

| Value | Meaning |
|---|---|
| empty (default) | no synchronous standby: every commit is asynchronous |
| `'standby1'` or `'FIRST 1 (standby1)'` | wait for `standby1` |
| `'FIRST 1 (a, b)'` | wait for the first of the list that is connected; the other is the spare |
| `'ANY 1 (a, b, c)'` | wait for any one of them: a quorum |

It reloads without a restart:

```
postgres=# ALTER SYSTEM SET synchronous_standby_names = 'FIRST 1 (standby1)';
postgres=# SELECT pg_reload_conf();
postgres=# SELECT application_name, sync_state, sync_priority FROM pg_stat_replication;
 application_name | sync_state | sync_priority 
------------------+------------+---------------
 standby1         | sync       |             1
(1 row)
```

With the standby healthy the commit is a round trip longer, here well under a millisecond on one machine:

```
shop=# \timing on
shop=# INSERT INTO audit_log(note) VALUES ('sync ok');
INSERT 0 1
Time: 0.619 ms
```

## When the standby is gone

Stop the standby and write again. The commit does not fail and does not finish; it waits.

```
shop=# INSERT INTO audit_log(note) VALUES ('sync blocked');
```

From another session:

```
postgres=# SELECT pid, state, wait_event_type, wait_event, left(query,50) q
postgres-#   FROM pg_stat_activity WHERE wait_event = 'SyncRep';
-[ RECORD 1 ]---+---------------------------------------------------
pid             | 236
state           | active
wait_event_type | IPC
wait_event      | SyncRep
q               | insert into audit_log(note) values ('sync blocked'
```

The row is not visible to other sessions while the commit waits. If you cancel the wait, the transaction is kept on the primary only:

```
WARNING:  canceling wait for synchronous replication due to user request
DETAIL:  The transaction has already committed locally, but might not have been replicated to the standby.
```

Three rules follow:

- **One synchronous standby is a single point of failure for writes.** If it stops, every writing session hangs. Use `ANY 1 (a, b)` with at least two standbys, or turn synchronous replication off by emptying the setting and reloading.
- **Per transaction:** `SET LOCAL synchronous_commit = local;` lets a batch job skip the wait for one transaction.
- **Watch it:** alert on sessions with `wait_event = 'SyncRep'` and on `sync_state` changing from `sync` to anything else.

Synchronous replication protects the data you committed; it does not make failover automatic. Promotion is the High availability section.

> **Key idea:** a slot makes the primary keep WAL for a standby, so cap it with `max_slot_wal_keep_size` and watch `wal_status`; `synchronous_commit` with `synchronous_standby_names` makes commits wait for the standby, so give it a quorum of at least two so that one lost standby does not freeze your writes.
