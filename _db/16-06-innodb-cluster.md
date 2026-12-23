---
title: "InnoDB Cluster"
order: 6
level: high-availability
summary: "Build and run a three-member InnoDB Cluster with MySQL Shell's AdminAPI, read its status, switch over and survive a failure, and see where MySQL Router, InnoDB ReplicaSet and ClusterSet fit."
topics: ["InnoDB Cluster", "MySQL Shell", "MySQL Router", "ReplicaSet"]
takeaways:
  - "InnoDB Cluster is Group Replication plus MySQL Shell (AdminAPI) to manage it plus MySQL Router to route clients."
  - "Prepare each server with `dba.configureInstance()`, create the cluster once, then `addInstance()` the others."
  - "`cluster.status()` reports `OK` for three online members and `OK_NO_TOLERANCE_PARTIAL` when one is missing."
  - "`setPrimaryInstance()` is the planned switchover; a crashed primary is replaced automatically."
  - "InnoDB ReplicaSet has no automatic failover; ClusterSet adds asynchronous replica clusters for another site."
---

## The three parts

An **InnoDB Cluster** is the Group Replication of the previous module with the awkward parts taken away. It has three parts:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">MySQL Router</span><span class="stack-mode">clients connect here</span></div>
    <ul><li>A light proxy that knows the cluster's current topology and sends read-write traffic to the primary and read-only traffic to the secondaries. After a failover it just follows the new primary.</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">MySQL Server + Group Replication</span><span class="stack-mode">three or more members</span></div>
    <ul><li>The data and the consensus: the module you just read, driven for you. A cluster has at least three members to tolerate a failure.</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">MySQL Shell AdminAPI</span><span class="stack-mode">you operate from here</span></div>
    <ul><li>The <code>dba</code> and <code>cluster</code> objects (JavaScript or Python) that create the cluster, add and remove members, switch the primary and report status. A metadata schema on the members records the cluster layout.</li></ul>
  </div>
</figure>

You do not write the `group_replication_*` settings yourself. The Shell sets them, creates the recovery accounts and provisions new members, by cloning or by replaying the binary log.

## Prepare the servers

Run the Shell on a machine that can reach all members. Check each server first, then let the Shell fix its configuration and create an administration account for the cluster:

```
$ mysqlsh --js root@cl1:3306 -e "dba.checkInstanceConfiguration('root@cl1:3306')"
Validating local MySQL instance listening at port 3306 for use in an InnoDB Cluster...

This instance reports its own address as cl1:3306

Checking whether existing tables comply with Group Replication requirements...
No incompatible tables detected

Checking instance configuration...
Instance configuration is compatible with InnoDB cluster

The instance 'cl1:3306' is valid for InnoDB Cluster usage.
```

```
$ mysqlsh --js root@cl1:3306 -e "dba.configureInstance('root@cl1:3306', {clusterAdmin: 'icadmin', clusterAdminPassword: 'icpw'})"
...
Creating user icadmin@%.
Account icadmin@% was successfully created.

The instance 'cl1:3306' is valid for InnoDB Cluster usage.

Successfully enabled parallel appliers.
```

Repeat for every member. When a setting is wrong, `configureInstance` fixes it (it can also write the option file named by `mycnfPath`, and with `restart: true` it restarts the server to finish the change). Give every server a unique `server_id` and a resolvable `report_host` beforehand. From now on use the `icadmin` account, not `root`.

## Create the cluster and add members

Connect to the first member, create the cluster there, then add the others:

```
$ mysqlsh --js icadmin@cl1:3306
 JS > var cluster = dba.createCluster('shopcluster')
A new InnoDB Cluster will be created on instance 'cl1:3306'.
...
Cluster successfully created. Use Cluster.addInstance() to add MySQL instances.
At least 3 instances are needed for the cluster to be able to withstand up to
one server failure.
 JS > cluster.addInstance('icadmin@cl2:3306', {recoveryMethod: 'incremental'})
 JS > cluster.addInstance('icadmin@cl3:3306', {recoveryMethod: 'incremental'})
```

`recoveryMethod` chooses how a new member gets the data:

| Method | How | Use when |
|---|---|---|
| `clone` | replaces the new member's state with a full snapshot of another member (clone plugin), then recovery continues | large data sets; the new member restarts, so it needs a process manager |
| `incremental` | applies the transactions the new member lacks, copied from another member | the binary logs still hold everything, for example a fresh cluster |
| `auto` | the Shell decides | default |

A server with no process manager to restart it, such as a bare container, cannot take a clone, so the examples use `incremental`. A systemd service can.

Look at the result:

```
 JS > cluster.status()
{
    "clusterName": "shopcluster", 
    "defaultReplicaSet": {
        "name": "default", 
        "primary": "cl1:3306", 
        "ssl": "REQUIRED", 
        "status": "OK", 
        "statusText": "Cluster is ONLINE and can tolerate up to ONE failure.", 
        "topology": {
            "cl1:3306": {
                "address": "cl1:3306", 
                "memberRole": "PRIMARY", 
                "mode": "R/W", 
                "replicationLag": "applier_queue_applied", 
                "role": "HA", 
                "status": "ONLINE", 
                "version": "8.4.13"
            }, 
            ...
        }, 
        "topologyMode": "Single-Primary"
    }, 
    "groupInformationSourceMember": "cl1:3306"
}
```

The two fields to alert on are `status` and `statusText`. `cluster.options()` lists the group-wide settings the Shell manages (member SSL mode, communication stack and others); in 8.4 the stack is `MYSQL`, so members talk through their normal SQL port instead of a separate 33061 port.

| `status` | Meaning |
|---|---|
| `OK` | all members online, can tolerate one failure |
| `OK_NO_TOLERANCE` | working, but the next failure stops it (seen with a one-member cluster) |
| `OK_NO_TOLERANCE_PARTIAL` | a member is not active and no further failure is tolerated |
| `NO_QUORUM` | majority lost, no writes |

## Switchover and failover

A planned switchover, with the usual check of running transactions:

```
 JS > cluster.setPrimaryInstance('icadmin@cl2:3306')
Setting instance 'cl2:3306' as the primary instance of cluster 'shopcluster'...

Instance 'cl3:3306' remains SECONDARY.
Instance 'cl1:3306' was switched from PRIMARY to SECONDARY.
Instance 'cl2:3306' was switched from SECONDARY to PRIMARY.

The instance 'cl2:3306' was successfully elected as primary.
```

An unplanned one needs nothing from you. With the primary `cl2` frozen for 30 seconds, the status asked of `cl3` read:

```
"status": "OK_NO_TOLERANCE_PARTIAL",
"statusText": "Cluster is NOT tolerant to any failures. 1 member is not active.",
```

with `cl1` now `PRIMARY` and `cl2` shown as `(MISSING)`. A member that cannot be reached by the Shell shows its error under the entry:

```
"cl3:3306": {
    "address": "cl3:3306", 
    "memberRole": "SECONDARY", 
    "mode": "n/a", 
    "role": "HA", 
    "shellConnectError": "MySQL Error 2013: Could not open connection to 'cl3:3306': Lost connection to MySQL server at 'waiting for initial communication packet', system error: 110", 
    "status": "(MISSING)"
}
```

After the member was unfrozen it rejoined on its own, and the status went back to `OK`. If a member does not return by itself, `cluster.rejoinInstance(...)` brings it back, and `cluster.rescan()` reconciles the Shell's metadata with the real group (new members that joined outside the Shell, members that disappeared, changed settings).

The recovery tools for the bad days:

| Situation | Tool |
|---|---|
| majority lost, but one partition is known to be the right one | `cluster.forceQuorumUsingPartitionOf(instance)`: last resort, it can create split brain if another partition is still running somewhere |
| every member is offline (power cut) | `dba.rebootClusterFromCompleteOutage()` it can pick the primary with `primary`, check first with `dryRun`, and `force` goes on even if some members cannot be reached |
| a member's data is wrong or gone | `cluster.removeInstance()` and add it again with `clone` |

## Routing with MySQL Router

MySQL Router is a separate program, installed from the MySQL repositories (it is not in the server image used here, so this section only describes it). You point it at one cluster member once, and it configures itself from the cluster metadata. This is called bootstrapping:

```
$ mysqlrouter --bootstrap icadmin@cl1:3306 ...
```

It then listens on separate ports for read-write and read-only traffic (6446 and 6447 are the defaults for the classic protocol, 64460 and 64470 for the X protocol). The application connects to the Router port on its own host or on a small load-balanced pair of hosts, and never to a member. The Router notices a member that is not available and a new primary, which is how clients follow a failover without a connection-string change. Run more than one Router, since the Router is itself a process that can fail; the application-side Router on each application host is the common layout. The AdminAPI can list the registered routers and their settings (`cluster.listRouters()`, `cluster.routerOptions()`), and the cluster status includes them.

Compare with the PostgreSQL side: there it is a multi-host connection string, a proxy such as HAProxy, or a manager like Patroni; here Shell and Router ship together.

## Other shapes

- **InnoDB ReplicaSet** is a primary with asynchronous replicas, managed by the same Shell (`dba.createReplicaSet()`). It has no automatic failover and no protection against partial data loss in a crash. You switch over with `setPrimaryInstance()` and fail over by hand with `forcePrimaryInstance()`. It suits read scale-out and simple setups; choose a cluster for HA.
- **InnoDB ClusterSet** links a primary cluster to replica clusters in other sites by asynchronous replication, for disaster recovery (`cluster.createClusterSet()`). It does not give the consistency and data-loss guarantees of one cluster, and the promotion of a replica cluster is an explicit decision.
- **Multi-primary** mode for a cluster exists, with the conflict limits described in the Group Replication module. Single-primary is the default.

> **Key idea:** InnoDB Cluster is Group Replication with Shell for operations and Router for clients: prepare members with `configureInstance`, create once, add two, read `status`, and use ReplicaSet or ClusterSet only when you accept manual failover or asynchronous distance.
