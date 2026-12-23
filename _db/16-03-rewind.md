---
title: "Rewind"
order: 3
level: high-availability
summary: "Split brain and fencing in PostgreSQL, and how to bring a former primary back as a standby with pg_rewind instead of rebuilding it."
topics: ["split brain", "fencing", "pg_rewind", "timeline"]
takeaways:
  - "Split brain is two servers both accepting writes; each commit on the losing one is lost when you pick a winner."
  - "Fence the old primary before or while you promote: stop it, cut its network or power it off (STONITH)."
  - "Starting a diverged server as a standby fails with `new timeline 3 forked off current database system timeline 2`."
  - "`pg_rewind --source-server=... -R` copies only the changed blocks; the target must be shut down cleanly first."
  - "pg_rewind copies config files from the source, so fix `primary_slot_name` and `primary_conninfo` before the first start."
---

## How split brain happens

The previous module promoted `db3` while `db2` was primary. Suppose `db2` was only cut off from the network, not dead. Nothing tells it to stop. Clients that can still reach it keep writing, and clients that follow the new routing write to `db3`. Now two servers think they are primary, on different timelines.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 196" role="img" aria-label="Split brain. Before the cut, clients write to db2 and db3 and db1 follow db2. After the cut, db2 is isolated but still accepts writes on timeline 2, while db3 was promoted to timeline 3 and db1 follows it. Both accept writes and their data differs. Fencing db2 and running pg_rewind against db3 turns db2 into a standby again.">
    <defs><marker id="a1603-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="10" width="140" height="30" rx="6" /><text x="70" y="25">client A</text></g>
    <g class="node node--muted"><rect x="0" y="146" width="140" height="30" rx="6" /><text x="70" y="161">client B</text></g>
    <g class="node node--call"><rect x="260" y="2" width="220" height="46" rx="6" /><text x="370" y="19">db2: still primary</text><text x="370" y="37">timeline 2</text></g>
    <g class="node node--ok"><rect x="260" y="138" width="220" height="46" rx="6" /><text x="370" y="155">db3: promoted</text><text x="370" y="173">timeline 3</text></g>
    <g class="node node--muted"><rect x="600" y="146" width="140" height="30" rx="6" /><text x="670" y="161">db1: standby</text></g>
    <path class="edge" d="M140 25H260" marker-end="url(#a1603-arrow)" />
    <text class="edge-label" x="168" y="18">writes</text>
    <path class="edge" d="M140 161H260" marker-end="url(#a1603-arrow)" />
    <text class="edge-label" x="168" y="154">writes</text>
    <path class="edge" d="M480 161H600" marker-end="url(#a1603-arrow)" />
    <text class="edge-label" x="510" y="154">WAL</text>
    <path class="edge" d="M370 48V138" />
    <text class="edge-label" x="540" y="98">network cut, data diverges</text>
  </svg>
  <figcaption>Both servers accept writes: whatever the loser commits has no future</figcaption>
</figure>

In the lab, the isolated `db2` took an insert (`lost@example.com`) while `db3` was promoted and took a different one. Once the network came back, both answered as primaries and held different data:

```
db2: f|10
db3: f|10
```

The first column is `pg_is_in_recovery()`, so `f` means "not in recovery", a primary. Both have ten customers, but not the same ten. Merging them is a manual data repair job. The practical answer is to prevent it.

## Fencing

**Fencing** (also called STONITH, "shoot the other node in the head") means making sure the old primary cannot take writes before the new one does. The PostgreSQL documentation calls for a mechanism that tells a restarted old primary it is no longer primary. Options, from gentle to hard:

| Method | How | Weakness |
|---|---|---|
| Stop the service | `pg_ctl stop`, `systemctl stop` | needs a working connection to the machine |
| Remove the route | take away the virtual IP, close the port at the proxy | a client with an open connection may stay attached |
| Cut the network or storage | security group, switch port, detach the volume | needs access to the platform |
| Power off | cloud API stop, power switch | the strongest, and the slowest to build |

A good HA tool does this itself, which is one of the reasons the next module recommends one. The old primary should also stop on its own when it loses the voting majority; tools do that with a lease that expires.

## What the naive rejoin looks like

Stop `db2` and try the obvious thing: mark it as a standby of the new primary and start it. The log of `db2` then shows:

```
$ pg_ctl -D $PGDATA stop -m fast -w
$ touch $PGDATA/standby.signal
$ pg_ctl -D $PGDATA -w start
LOG:  replication terminated by primary server
DETAIL:  End of WAL reached on timeline 2 at 0/0446E238.
LOG:  new timeline 3 forked off current database system timeline 2 before current recovery point 0/04481B70
```

The standby wrote WAL on timeline 2 past the fork point 0/0446E238, so it has records the new primary never saw. The log repeats this until you stop the server. It cannot be fixed by waiting.

Your options are a full re-clone with `pg_basebackup` (always works, copies everything) or `pg_rewind` (fast when the database is large and little has changed).

## pg_rewind

`pg_rewind` finds the fork point from the two timeline histories, reads the target's WAL back to the last checkpoint before it, and copies from the source only the blocks the target changed since then, plus the files that are new. After it runs, the target looks like a base backup of the source.

Requirements:

| Need | Why |
|---|---|
| `wal_log_hints = on` or data checksums enabled when the cluster was created | so changed blocks can be found; checksums are the default in `initdb` |
| `full_page_writes = on` | the default |
| the target shut down cleanly | otherwise `pg_rewind` runs crash recovery first, in single-user mode |
| the target's WAL back to the fork point | otherwise copy it from the archive or use `-c` with a `restore_command` |

The source can be a running server (`--source-server`), which needs a connection with the right to call a few file functions, or a stopped data directory (`--source-pgdata`). A superuser works. The manual lists four `GRANT EXECUTE` statements for a dedicated login role, so you can avoid giving a tool the superuser password.

Always try a dry run first. It does everything except write:

```
$ pg_rewind --target-pgdata=$PGDATA --source-server="host=db3 user=postgres dbname=postgres" -R -P -n
pg_rewind: executing in dry-run mode
pg_rewind: detail: The target directory will not be modified.
pg_rewind: connected to server
pg_rewind: servers diverged at WAL location 0/0446E238 on timeline 2
pg_rewind: rewinding from last common checkpoint at 0/0446E180 on timeline 2
pg_rewind: reading source file list
pg_rewind: reading target file list
pg_rewind: reading WAL in target
pg_rewind: need to copy 68 MB (total source directory size is 94 MB)
...
pg_rewind: Done!
```

Remove `-n` to do it. `-R` writes `standby.signal` and a `primary_conninfo` for the source, so the target starts as its standby. The 68 MB is large for a 94 MB database because WAL written after the fork is copied in full; on a big database with little divergence the saving is far larger.

If `pg_rewind` fails halfway, the target is probably unusable: take a fresh base backup.

### Fix the copied configuration

`pg_rewind` copies configuration files from the source, including `postgresql.auto.conf`. That file on `db3` said `primary_slot_name = 'slot_3'`, so the rewound `db2` tried to use `db3`'s own slot and failed to stream:

```
FATAL:  could not start WAL streaming: ERROR:  replication slot "slot_3" does not exist
```

Set the right values, then reload. The server is already running as a standby, so `ALTER SYSTEM` works:

```
shop=# ALTER SYSTEM SET primary_slot_name = 'slot_2';
shop=# SELECT pg_reload_conf();
shop=# SELECT status, sender_host, slot_name, received_tli FROM pg_stat_wal_receiver;
  status   | sender_host | slot_name | received_tli 
-----------+-------------+-----------+--------------
 streaming | db3         | slot_2    |            3
(1 row)
```

The slot must exist on `db3` first. Check the result on all three: the two standbys have the same rows as the primary and the row written on the losing branch is gone.

```
db1: t|10|before@example.com,new@example.com
db2: t|10|before@example.com,new@example.com
db3: f|10|before@example.com,new@example.com
```

The lost commit is not recoverable from the standby. If it matters, extract it from the old data directory before the rewind, or reconcile by hand.

## After a clean switchover

If the old primary shut down cleanly and the standby replayed everything, no data diverged, and `pg_rewind` says so without touching data:

```
$ pg_rewind --target-pgdata=$PGDATA --source-server="host=db2 user=postgres dbname=postgres" -R -P
pg_rewind: connected to server
pg_rewind: servers diverged at WAL location 0/0446DC80 on timeline 1
pg_rewind: no rewind required
```

With `-R` it still wrote `standby.signal` and the connection settings, so after adding the slot name you start the server and it joins as a standby. It is a handy way to get that file right every time.

> **Key idea:** Fence the old primary before the new one takes writes; when it comes back, a dry-run `pg_rewind` turns it into a standby cheaply, and the copied configuration, such as the slot name, must be checked before it starts.
