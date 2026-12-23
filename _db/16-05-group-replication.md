---
title: "Group Replication"
order: 5
level: high-availability
summary: "MySQL Group Replication in single-primary mode: three members, a majority vote, automatic primary election, failure detection, expulsion and quorum loss, built and broken on real servers."
topics: ["Group Replication", "quorum", "single-primary", "failure detection"]
takeaways:
  - "A group of `2f + 1` members survives `f` failures: three members tolerate one, five tolerate two."
  - "In single-primary mode the secondaries run with `super_read_only=ON`; a write there fails with error 1290."
  - "A silent member is suspected after about 5 seconds and expelled after `group_replication_member_expel_timeout` (default 5) more."
  - "Without a majority the group blocks writes instead of electing two primaries; a pending write may complete when quorum returns."
  - "A fresh member whose own GTIDs are not in the group is refused: reset them with `RESET BINARY LOGS AND GTIDS`."
---

## What it is

**Group Replication** (GR) is a MySQL plugin that makes a set of servers act as one replicated database. Unlike the asynchronous replication of the Replication section, the members run a consensus protocol (a Paxos variant): a transaction commits only after a majority of the group has agreed on its place in the global order. That gives you built-in membership tracking, failure detection and, in single-primary mode, automatic election of a new primary.

| | Single-primary (the usual choice) | Multi-primary |
|---|---|---|
| Writers | one member; the rest are read-only (`super_read_only=ON`) | all members |
| On primary failure | a secondary is elected automatically | nothing to elect; the application must cope with conflicts |
| DDL | no special care | needs extra care |

This module builds a single-primary group of three. Multi-primary mode exists; the application then has to handle write conflicts, so a DevOps default is single-primary.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 204" role="img" aria-label="A group of three members. my1 is the primary and my2 and my3 are secondaries, joined by a consensus channel. Case 1: my1 fails, my2 and my3 are a majority of two out of three, writes go on, and my2 is elected primary. Case 2: my2 and my3 are both lost, my1 alone is a minority of one out of three, has no quorum and blocks writes.">
    <g class="node node--ok"><rect x="0" y="6" width="150" height="40" rx="6" /><text x="75" y="30">my1 PRIMARY</text></g>
    <g class="node node--proc"><rect x="200" y="6" width="150" height="40" rx="6" /><text x="275" y="30">my2 SECONDARY</text></g>
    <g class="node node--proc"><rect x="400" y="6" width="150" height="40" rx="6" /><text x="475" y="30">my3 SECONDARY</text></g>
    <text class="edge-label" x="650" y="30">3 of 3 online</text>
    <g class="node node--call"><rect x="0" y="76" width="150" height="40" rx="6" /><text x="75" y="100">my1 lost</text></g>
    <g class="node node--ok"><rect x="200" y="76" width="150" height="40" rx="6" /><text x="275" y="100">my2 ELECTED</text></g>
    <g class="node node--proc"><rect x="400" y="76" width="150" height="40" rx="6" /><text x="475" y="100">my3 SECONDARY</text></g>
    <text class="edge-label" x="650" y="100">2 of 3: quorum</text>
    <g class="node node--muted"><rect x="0" y="146" width="150" height="40" rx="6" /><text x="75" y="170">my1 alone</text></g>
    <g class="node node--call"><rect x="200" y="146" width="150" height="40" rx="6" /><text x="275" y="170">my2 lost</text></g>
    <g class="node node--call"><rect x="400" y="146" width="150" height="40" rx="6" /><text x="475" y="170">my3 lost</text></g>
    <text class="edge-label" x="650" y="170">1 of 3: no quorum</text>
  </svg>
  <figcaption>A majority keeps going, a minority stops; that is the whole split-brain protection</figcaption>
</figure>

### Why three members

| Group size | Majority | Failures tolerated at once |
|---|---|---|
| 2 | 2 | none |
| 3 | 2 | one |
| 5 | 3 | two |
| 7 | 4 | three |
| 9 | 5 | four |

The formula is `n = 2f + 1`. Four members tolerate no more failures than three, so use odd sizes: three for most, five when you must survive two. Spread members over failure domains: two in one zone and one in another loses quorum if that first zone fails.

## Configure the members

Every member needs the same kind of settings. This is the option file of the first one (`server_id` is different on each):

```
[mysqld]
server_id=1
gtid_mode=ON
enforce_gtid_consistency=ON
disabled_storage_engines="MyISAM,BLACKHOLE,FEDERATED,ARCHIVE,MEMORY"
plugin_load_add=group_replication.so
loose-group_replication_group_name="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
loose-group_replication_start_on_boot=OFF
loose-group_replication_local_address="my1:33061"
loose-group_replication_group_seeds="my1:33061,my2:33061,my3:33061"
loose-group_replication_bootstrap_group=OFF
```

| Setting | Meaning |
|---|---|
| `gtid_mode`, `enforce_gtid_consistency` | GR works on GTIDs; both on |
| `disabled_storage_engines` | everything in a group must be InnoDB with primary keys; this blocks other engines |
| `plugin_load_add` | loads the plugin at start; better than installing it by hand |
| `group_replication_group_name` | the group's identity: any valid UUID (`SELECT UUID()`) |
| `group_replication_start_on_boot` | keep `OFF` while you set up; switch to `ON` once it works so members rejoin after a restart |
| `group_replication_local_address` | host and port for member-to-member traffic; 33061 is the usual port. **Not** the client port, and the name must resolve on every member |
| `group_replication_group_seeds` | members a joiner contacts first (their local addresses) |
| `group_replication_bootstrap_group` | never leave this `ON` in a file, or a restart starts a second group with the same name |

The `loose-` prefix tells the server to ignore a variable it does not know. It is needed when the data directory is initialized with these options in the file, because the plugin is not loaded during initialization and the variables would abort it. The server accepts this file (`mysqld --validate-config` exits 0). Also set `report_host` to a name the other members can resolve; the member list shows it.

The members need an account for distributed recovery, the data copy that a joiner does from an existing member:

```
mysql> SET SQL_LOG_BIN=0;
mysql> CREATE USER 'rpl_user'@'%' IDENTIFIED BY 'rpl_pw';
mysql> GRANT REPLICATION SLAVE, CONNECTION_ADMIN, BACKUP_ADMIN, GROUP_REPLICATION_STREAM ON *.* TO 'rpl_user'@'%';
mysql> SET SQL_LOG_BIN=1;
mysql> CHANGE REPLICATION SOURCE TO SOURCE_USER='rpl_user', SOURCE_PASSWORD='rpl_pw'
    ->   FOR CHANNEL 'group_replication_recovery';
mysql> SET GLOBAL group_replication_recovery_get_public_key=ON;
```

The password is shown as a plain literal for the lab. Use a real secret and a TLS-protected recovery channel in production, as the Users and access section describes for accounts in general. `get_public_key` lets the `caching_sha2_password` login work without TLS.

## Bootstrap and join

Exactly one member starts the group, once:

```
mysql> SET GLOBAL group_replication_bootstrap_group=ON;
mysql> START GROUP_REPLICATION;
mysql> SET GLOBAL group_replication_bootstrap_group=OFF;
mysql> SELECT MEMBER_HOST, MEMBER_STATE, MEMBER_ROLE FROM performance_schema.replication_group_members;
+-------------+--------------+-------------+
| MEMBER_HOST | MEMBER_STATE | MEMBER_ROLE |
+-------------+--------------+-------------+
| my1         | ONLINE       | PRIMARY     |
+-------------+--------------+-------------+
```

Load the `shop` data on the primary, then start the others with `START GROUP_REPLICATION`. A joiner copies what it is missing from a donor, which is why the `shop` tables appear on `my2` and `my3` by themselves.

The first attempt to join `my2` failed in the lab, and this is a trap worth knowing. A new server that was initialized with GTIDs on has executed a few transactions of its own (the root account setup). The group does not have them, so it refuses the member:

```
ERROR 3092 (HY000): The server is not configured properly to be an active member of the group. Please see more details on error log.
```
```
[ERROR] Plugin group_replication reported: 'This member has more executed transactions than those present in the group. Local transactions: b5524ae7-fed3-11f1-87d9-9e4062464617:1-5 > Group transactions: aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa:1-10, b542e953-fed3-11f1-9af9-8ec54d5c7af9:1-5'
```

For a brand new, empty member the cure is to clear its own history first. Never do this on a member that holds data you need:

```
mysql> RESET BINARY LOGS AND GTIDS;
mysql> START GROUP_REPLICATION;
```

The same error appears when an old primary comes back with commits the group never received, and there it protects you from a split brain. Do not "fix" that by resetting; see the failover section below.

```
mysql> SELECT MEMBER_HOST, MEMBER_STATE, MEMBER_ROLE FROM performance_schema.replication_group_members;
+-------------+--------------+-------------+
| MEMBER_HOST | MEMBER_STATE | MEMBER_ROLE |
+-------------+--------------+-------------+
| my1         | ONLINE       | PRIMARY     |
| my2         | ONLINE       | SECONDARY   |
| my3         | ONLINE       | SECONDARY   |
+-------------+--------------+-------------+
```

Secondaries are read-only for everyone, including `root`:

```
mysql> INSERT INTO shop.customers(email, name, country) VALUES ('x@example.com', 'X', 'RO');
ERROR 1290 (HY000): The MySQL server is running with the --super-read-only option so it cannot execute this statement
```

Member states you will see: `ONLINE`, `RECOVERING` (copying data after a join), `UNREACHABLE` (suspected by the others), `OFFLINE` and `ERROR`.

## Failure detection and election

Each member listens to every other. After 5 seconds of silence it marks that member `UNREACHABLE` in its own view. If the group agrees that the member is gone, it is expelled once `group_replication_member_expel_timeout` seconds more have passed (default 5). Then, if it was the primary, a new one is elected.

`my1` (the primary) was frozen, as `kill -STOP` would do to `mysqld` on a real host. That stops all its processes without closing its connections, a good model of a hung machine. The member list on `my2`, sampled every 3 seconds (condensed to one line per sample):

```
t=3s    my1 ONLINE       PRIMARY      my2 ONLINE SECONDARY   my3 ONLINE SECONDARY
t=6s    my1 UNREACHABLE  PRIMARY      my2 ONLINE SECONDARY   my3 ONLINE SECONDARY
  ...
t=21s   my1 UNREACHABLE  PRIMARY      my2 ONLINE SECONDARY   my3 ONLINE SECONDARY
t=24s   my2 ONLINE       PRIMARY      my3 ONLINE SECONDARY
```

The log on `my2` gave the exact moments: unreachable at 13:28:49, `Members removed from the group: my1` and `A new primary with address my2:3306 was elected` at 13:29:05. About 20 seconds of write outage with the defaults. Lower the expel timeout and you fail over sooner but expel members on a network blip; raise it and short hiccups are tolerated but real failures take longer.

The new primary stays read-only until it has applied everything the old primary had committed. The default `group_replication_consistency=BEFORE_ON_PRIMARY_FAILOVER` holds new transactions during that catch-up so clients never read stale rows.

When `my1` was unfrozen it found it had been expelled and rejoined by itself, as a secondary:

```
... Auto-rejoin procedure attempt 1 of 3 finished. Member was able to join the group.
... This server was declared online within the replication group.
```

| Setting | Default | What it does |
|---|---|---|
| `group_replication_member_expel_timeout` | 5 | seconds after suspicion before expulsion |
| `group_replication_autorejoin_tries` | 3 | how often an expelled member tries to return, 5 minutes apart; while trying it is read-only and may serve stale reads |
| `group_replication_exit_state_action` | `OFFLINE_MODE` | what a member does when it leaves the group for good: here it goes offline and refuses ordinary clients |
| `group_replication_unreachable_majority_timeout` | 0 | seconds a minority waits before leaving the group; 0 means it waits forever |
| `group_replication_consistency` | `BEFORE_ON_PRIMARY_FAILOVER` | how long to hold reads and writes for consistency |

## Losing the majority

Freezing `my1` and `my3` together leaves `my2` alone:

```
mysql> SELECT MEMBER_HOST, MEMBER_STATE, MEMBER_ROLE FROM performance_schema.replication_group_members;
+-------------+--------------+-------------+
| MEMBER_HOST | MEMBER_STATE | MEMBER_ROLE |
+-------------+--------------+-------------+
| my1         | UNREACHABLE  | SECONDARY   |
| my2         | ONLINE       | PRIMARY     |
| my3         | UNREACHABLE  | SECONDARY   |
+-------------+--------------+-------------+
```

`my2` still says `ONLINE` and still shows as `PRIMARY`, but it cannot tell a dead pair from a cut network, so it does not decide anything. An `INSERT` hung until the client gave up after 8 seconds. When the two members were unfrozen, the insert was applied anyway: a client timeout on a blocked write does not mean the write failed. Check before you retry.

For a real loss of quorum the choices are:

1. Bring the members back. This is the normal fix.
2. Set `group_replication_unreachable_majority_timeout` ahead of time so a stranded minority leaves the group instead of waiting forever.
3. As a last resort, force a new membership with `group_replication_force_members`, listing only the members that are alive. Before you do, be sure the excluded members are really stopped. If they are running and can reach each other, they form a majority of their own and you create the split brain the vote was preventing.

## A planned switchover

Moving the primary on purpose, for maintenance, is one function call on any member. It waits for running transactions (the second argument is a timeout in seconds, 1 to 3600) and then swaps the roles:

```
mysql> SELECT group_replication_set_as_primary('b3f68ba3-fed4-11f1-b859-32b5ea45079e', 60);
+------------------------------------------------------------------------------+
| group_replication_set_as_primary('b3f68ba3-fed4-11f1-b859-32b5ea45079e', 60) |
+------------------------------------------------------------------------------+
| Primary server switched to: b3f68ba3-fed4-11f1-b859-32b5ea45079e             |
+------------------------------------------------------------------------------+
```

The argument is the member's `server_uuid` (`SELECT @@server_uuid` on that member). Other helpful views: `performance_schema.replication_group_member_stats` shows `COUNT_TRANSACTIONS_IN_QUEUE` per member, which is the lag you watch, and the monitoring tools of the Monitoring section can alert on `MEMBER_STATE`.

Group Replication does not move clients. Applications must reconnect to the new primary, with a router or a load balancer, which the next module adds.

> **Key idea:** Group Replication gives three data-holding members a majority vote: one failure is absorbed in about 20 seconds with defaults, two failures stop writes on purpose, and `RESET BINARY LOGS AND GTIDS` is only for a member that has nothing worth keeping.
