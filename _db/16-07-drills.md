---
title: "Drills"
order: 7
level: high-availability
summary: "How to rehearse failures: a drill plan with the numbers to record, the faults worth injecting in PostgreSQL and MySQL, alerts to keep, and a side-by-side comparison of the two HA stacks."
topics: ["failover drill", "chaos", "alerts", "runbook"]
takeaways:
  - "An HA setup that has never failed over on purpose is an untested guess: drill every quarter and after each change."
  - "Record four numbers each time: detection time, time to a writable primary, rows lost and time until clients work."
  - "Inject different faults: clean stop, frozen process, cut network, full outage. They exercise different code paths."
  - "After the drill, restore redundancy (rewind or rejoin) and confirm the group is back to `OK` before you call it done."
  - "Alert on member state, replication lag and the number of voters, not only on whether the primary answers."
---

## Why drill

Everything so far works in a demo. Real failures arrive with a half-reached standby, a stale proxy, a pool holding dead connections or a runbook step nobody remembers. The only way to find those is to cause the failure while you are watching. Treat the drill as a normal change with a start and end time, an owner and a written outcome.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 124" role="img" aria-label="The drill loop in five steps: plan the fault and the expected result, inject the fault, observe and time it, restore redundancy, write down the numbers and fix the gaps, then repeat.">
    <defs><marker id="a1607-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="30" width="120" height="56" rx="6" /><text x="60" y="48">1. plan</text><text x="60" y="68">the result</text></g>
    <g class="node node--call"><rect x="155" y="30" width="120" height="56" rx="6" /><text x="215" y="48">2. inject</text><text x="215" y="68">one fault</text></g>
    <g class="node node--proc"><rect x="310" y="30" width="120" height="56" rx="6" /><text x="370" y="48">3. observe</text><text x="370" y="68">time it</text></g>
    <g class="node node--proc"><rect x="465" y="30" width="120" height="56" rx="6" /><text x="525" y="48">4. restore</text><text x="525" y="68">redundancy</text></g>
    <g class="node node--ok"><rect x="620" y="30" width="120" height="56" rx="6" /><text x="680" y="48">5. record</text><text x="680" y="68">fix, repeat</text></g>
    <path class="edge" d="M120 58H155" marker-end="url(#a1607-arrow)" />
    <path class="edge" d="M275 58H310" marker-end="url(#a1607-arrow)" />
    <path class="edge" d="M430 58H465" marker-end="url(#a1607-arrow)" />
    <path class="edge" d="M585 58H620" marker-end="url(#a1607-arrow)" />
  </svg>
  <figcaption>Step 4 is the one people skip: until redundancy is back, you are one failure from an outage</figcaption>
</figure>

Start in a staging copy of production with the same versions, settings and proxy. When you trust the procedure, do a **switchover** in production in a quiet hour, since it needs no failure. Do a real failure drill in production only with agreement of the owners and a rollback plan.

## The numbers to write down

| Number | How to get it |
|---|---|
| Time to detect | from the fault to the first log line or status change that mentions it |
| Time to a writable primary | from the fault until a test `INSERT` succeeds on the new primary |
| Rows lost | run a counter that inserts a numbered row every 100 ms before the drill; compare the last number seen with the last number that survived |
| Time until clients work | from the fault until the application's own health check and error rate are normal again |

Compare these with the RTO and RPO you set in the first module. The last row is often the worst: connection pools and DNS caches add minutes that the database itself never spent.

## Faults to inject

| Fault | PostgreSQL stack | MySQL stack | What it teaches |
|---|---|---|---|
| Clean stop of the primary | `pg_ctl stop -m fast`, then switchover | `setPrimaryInstance()` or `group_replication_set_as_primary()` | the planned path loses no rows |
| Hard stop of the process | `pg_ctl stop -m immediate` | stop the `mysqld` process with `SIGKILL` | crash recovery and last-commit loss under asynchronous replication |
| Frozen host or process | stop the primary's processes without closing sockets | the same; GR shows `UNREACHABLE` first | how long detection takes; the old primary may wake up later |
| Network cut around the primary | remove its network or security group | the same | split brain risk, fencing, `pg_rewind` or rejoin |
| Loss of a standby or member | stop one standby | stop one member | the setup keeps working and reports reduced tolerance |
| Loss of the majority | stop two of three | freeze two of three | writes must stop and not diverge; practice the recovery tool |
| Everything off | stop all | `rebootClusterFromCompleteOutage()` | cold start order and which node has the latest data |
| Restore from backup | restore into a new host | restore into a new host | the part HA cannot do |

Run each at least once. They exercise different parts of the tools, and the cases that look alike (stopped versus frozen) often behave differently.

## After the drill

1. Bring the old primary back: `pg_rewind` or a new base backup for PostgreSQL, automatic rejoin or `rejoinInstance()` for MySQL.
2. Confirm the standbys stream from the new primary on the new timeline (`pg_stat_replication`, `pg_stat_wal_receiver`), or that `cluster.status()` is `OK`.
3. Check that no replication slot on the new primary is inactive and growing WAL.
4. Check the application: pool sizes back to normal, no leftover connections to the old primary.
5. Put the old primary's role back, or leave it, and update the documentation: the primary is now a different machine.

## PostgreSQL and MySQL side by side

| | PostgreSQL | MySQL |
|---|---|---|
| Built-in automatic failover | no; add Patroni or another manager | yes, in Group Replication and InnoDB Cluster |
| Who votes | a separate store (etcd, Consul, ZooKeeper) with 3 or 5 nodes | the data members themselves; 3 or 5 |
| Promotion | `pg_ctl promote` or `pg_promote()` | election by the group, `group_replication_set_as_primary()` |
| Lost branch after a failover | timelines; `pg_rewind` or re-clone | errant GTIDs; the member is refused until you rebuild it |
| Routing | multi-host string with `target_session_attrs`, VIP or proxy | MySQL Router, or a proxy |
| Zero data loss | synchronous replication, with its latency cost | group consensus on every commit |
| Minimum for a failure | primary plus standby plus a 3-node store | three members |

None of this replaces the Backups and PITR section. Keep both.

## Alerts worth having

The Monitoring section shows how to export these; see [What to watch]({{ site.baseurl }}{% link _db/12-01-what-to-watch.md %}) for the general list. For HA add:

- the number of healthy voters (DCS nodes, or `ONLINE` rows in `replication_group_members`) below the majority plus one;
- any member in `UNREACHABLE`, `ERROR` or `(MISSING)`;
- replication lag in bytes and seconds, above the lag your RPO allows;
- an inactive replication slot, which keeps WAL on the primary;
- a second server answering as primary (`pg_is_in_recovery()` false on two hosts);
- time since the last successful drill.

## Managed services

The failover mechanics above are what a managed service performs for you. RDS Multi-AZ ([Multi-AZ]({{ site.baseurl }}{% link _aws/15-02-multi-az.md %})) and Aurora ([Aurora]({{ site.baseurl }}{% link _aws/15-09-aurora.md %})) change the work: you stop building and rewinding, and you still have to drill the reconnect, the pool settings and the restore.

> **Key idea:** Rehearse each kind of failure, time detection, promotion and client recovery, count lost rows, and finish every drill by restoring redundancy and writing down what was slower than your RTO.
