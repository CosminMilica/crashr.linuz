---
title: "Promotion"
order: 2
level: high-availability
summary: "Turn a PostgreSQL standby into the primary with pg_ctl promote or pg_promote(): a clean switchover step by step, timelines, history files and repointing the other standbys."
topics: ["pg_ctl promote", "pg_promote()", "timeline", "switchover"]
takeaways:
  - "`pg_ctl promote` and `SELECT pg_promote()` are the two ways to end recovery; promotion needs no restart."
  - "Switchover: stop the primary with `-m fast`, check the standby replayed its shutdown checkpoint, then promote."
  - "Every promotion starts a new timeline; the fork point is written to a `.history` file in `pg_wal`."
  - "Other standbys follow the new timeline by themselves when `recovery_target_timeline` is `latest`, the default."
  - "On failover pick the standby with the highest `pg_last_wal_receive_lsn()`: it has lost the least."
---

## Promotion is one command

A standby replays WAL forever. **Promotion** tells it to stop, finish replaying what it has, and start accepting writes. There are two ways, both without a restart:

| Way | Form | Notes |
|---|---|---|
| `pg_ctl promote` | `pg_ctl -D $PGDATA promote -w` | run as the OS user on the standby; `-w` waits until it is done |
| `pg_promote()` | `SELECT pg_promote();` | SQL, so a tool can call it over a connection; `wait` (default true) and `wait_seconds` (default 60) |

The lab for this section has three PostgreSQL 19 servers, `db1`, `db2` and `db3`, with `db1` as the primary and the other two streaming from it through their own replication slots. Building such a set is the Replication section's job. Here we only change who is primary.

```
shop=# SELECT application_name, state, sent_lsn, replay_lsn, sync_state FROM pg_stat_replication;
 application_name |   state   |  sent_lsn  | replay_lsn | sync_state 
------------------+-----------+------------+------------+------------
 walreceiver      | streaming | 0/0446DAA0 | 0/0446DAA0 | async
 walreceiver      | streaming | 0/0446DAA0 | 0/0446DAA0 | async
(2 rows)
```

## A planned switchover

You want `db2` to become primary and keep every committed row. The order matters.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 124" role="img" aria-label="Four steps of a switchover. Step 1: stop the application writes. Step 2: stop the old primary with a fast shutdown. Step 3: check that the standby replayed up to the shutdown checkpoint. Step 4: promote the standby and repoint the others.">
    <defs><marker id="a1602-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="30" width="170" height="56" rx="6" /><text x="85" y="48">1. quiesce</text><text x="85" y="68">stop app writes</text></g>
    <g class="node node--call"><rect x="191" y="30" width="170" height="56" rx="6" /><text x="276" y="48">2. stop old</text><text x="276" y="68">stop -m fast</text></g>
    <g class="node node--proc"><rect x="382" y="30" width="170" height="56" rx="6" /><text x="467" y="48">3. verify</text><text x="467" y="68">replay LSN ok</text></g>
    <g class="node node--ok"><rect x="573" y="30" width="170" height="56" rx="6" /><text x="658" y="48">4. promote</text><text x="658" y="68">repoint others</text></g>
    <path class="edge" d="M170 58H191" marker-end="url(#a1602-arrow)" />
    <path class="edge" d="M361 58H382" marker-end="url(#a1602-arrow)" />
    <path class="edge" d="M552 58H573" marker-end="url(#a1602-arrow)" />
  </svg>
  <figcaption>Stopping the old primary first means no write can land on it after the standby is promoted</figcaption>
</figure>

Stop the primary with a fast shutdown. It disconnects clients, writes a shutdown checkpoint and sends the remaining WAL to the connected standbys before it exits:

```
$ pg_ctl -D $PGDATA stop -m fast -w
waiting for server to shut down.... done
server stopped
$ pg_controldata $PGDATA | grep -E "Database cluster state|Latest checkpoint location|TimeLineID"
Database cluster state:               shut down
Latest checkpoint location:           0/0446DC00
Latest checkpoint's TimeLineID:       1
Latest checkpoint's PrevTimeLineID:   1
```

On the standby, check that replay has passed that checkpoint. The standby's number is the end of the checkpoint record, so it is a little larger than the "location" above, which is the start of the record:

```
shop=# SELECT pg_last_wal_replay_lsn();
 pg_last_wal_replay_lsn 
------------------------
 0/0446DC80
(1 row)
```

Then promote:

```
$ pg_ctl -D $PGDATA promote -w
waiting for server to promote.... done
server promoted
```

> **Note:** Do not use `-m immediate` for a switchover. It skips the shutdown checkpoint and leaves the old primary needing crash recovery, which makes the next rejoin slower and riskier.

## Timelines

Promotion forks history. The new primary starts a **timeline**: a numbered branch of WAL. The first timeline is 1, the first promotion creates 2, the next 3. The WAL file names start with the timeline number in hex, so `000000020000000000000004` is segment 4 on timeline 2. The fork point is saved in a small `.history` file next to the WAL:

```
$ cat $PGDATA/pg_wal/*.history
1	0/0446DC80	no recovery target specified
```

Read it as "timeline 1 ended at 0/0446DC80". The point of timelines is safety: a server that was on timeline 1 and kept writing past that point cannot silently join timeline 2, because their histories disagree. The next module shows the error you get and how to fix it.

The fork shows up in the control data only after the first checkpoint on the new primary, so force one when you want to see it:

```
shop=# CHECKPOINT;
CHECKPOINT
shop=# SELECT timeline_id FROM pg_control_checkpoint();
 timeline_id 
-------------
           2
(1 row)
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="Timelines drawn as three horizontal bars. Timeline 1 runs from the start to the fork point 0/0446DC80 where db2 was promoted. Timeline 2 continues from there and forks again at 0/0446E238 where db3 was promoted. Timeline 3 continues from the second fork.">
    <text class="edge-label" x="55" y="20">timeline 1</text>
    <g class="node node--muted"><rect x="110" y="6" width="190" height="22" rx="5" /><text x="205" y="17">db1 primary</text></g>
    <text class="edge-label" x="55" y="80">timeline 2</text>
    <g class="node node--proc"><rect x="300" y="66" width="190" height="22" rx="5" /><text x="395" y="77">db2 primary</text></g>
    <text class="edge-label" x="55" y="140">timeline 3</text>
    <g class="node node--ok"><rect x="490" y="126" width="240" height="22" rx="5" /><text x="610" y="137">db3 primary</text></g>
    <path class="edge" d="M300 28V66" />
    <path class="edge" d="M490 88V126" />
    <text class="edge-label" x="410" y="52">fork 0/0446DC80</text>
    <text class="edge-label" x="600" y="112">fork 0/0446E238</text>
  </svg>
  <figcaption>Each promotion is a fork. WAL that the old branch wrote after the fork point is not part of the new branch</figcaption>
</figure>

## Repoint the other standbys

`db3` still follows `db1`, which is down. Give it the new source. On the new primary, create the slot the standby uses (slots are not copied by promotion; the Replication section explains them), then change `primary_conninfo` on `db3`. In PostgreSQL 19 a reload is enough:

```
shop=# SELECT pg_create_physical_replication_slot('slot_3');
shop=# ALTER SYSTEM SET primary_conninfo = 'host=db2 user=replicator';
ALTER SYSTEM
shop=# SELECT pg_reload_conf();
 pg_reload_conf 
----------------
 t
(1 row)
shop=# SELECT status, sender_host, slot_name, received_tli FROM pg_stat_wal_receiver;
  status   | sender_host | slot_name | received_tli 
-----------+-------------+-----------+--------------
 streaming | db2         | slot_3    |            2
(1 row)
```

The log of `db3` shows it following the fork by itself, because `recovery_target_timeline` defaults to `latest`:

```
LOG:  replication terminated by primary server
DETAIL:  End of WAL reached on timeline 1 at 0/0446DC80.
LOG:  new target timeline is 2
LOG:  restarted WAL streaming at 0/04000000 on timeline 2
```

The password for the replication user comes from a `.pgpass` file or the environment, as described in [Connecting]({{ site.baseurl }}{% link _db/01-03-connecting.md %}).

## A failover

When the primary is gone, you do not get a clean shutdown, so the standbys may hold different amounts of WAL. Ask each one how far it got and promote the furthest:

```
shop=# SELECT pg_last_wal_receive_lsn(), pg_last_wal_replay_lsn();
```

The highest `pg_last_wal_receive_lsn()` has lost the least. Promote it with `pg_promote()`, then repoint the rest as above. Everything the old primary committed beyond that LSN, and had not sent, is gone from the new timeline. With asynchronous replication that is your RPO. If the old primary is still alive somewhere, it holds those rows and must not be allowed to take writes again: that is the next module.

> **Note:** On a standby that keeps a logical replication slot, promotion can stall while one backend is stuck writing to a client that no longer reads. Set `tcp_user_timeout` on the standby ahead of time to bound that wait, or end the session with `pg_terminate_backend()`.

> **Key idea:** Promotion is one command and no restart; do a switchover in the order stop, verify, promote, and for a failover promote the standby with the highest received LSN, then repoint the rest.
