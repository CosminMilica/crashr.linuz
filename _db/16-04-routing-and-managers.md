---
title: "Routing & managers"
order: 4
level: high-availability
summary: "How clients find the current PostgreSQL primary (multi-host connection strings, a virtual IP, a proxy) and why a cluster manager such as Patroni should make the failover decision."
topics: ["target_session_attrs", "virtual IP", "Patroni", "HAProxy"]
takeaways:
  - "List all hosts in the connection string and add `target_session_attrs=read-write` so libpq picks the primary."
  - "`read-write` also rejects a session whose `default_transaction_read_only` is on, not only standbys."
  - "`prefer-standby` with `load_balance_hosts=random` spreads read-only clients and still works when no standby is left."
  - "Scripts that promote on a timeout cause split brain; a cluster manager adds a majority vote in a separate store."
  - "Patroni keeps its state in etcd, Consul or ZooKeeper, which should run on 3 or 5 nodes."
---

## Two problems, not one

A failover has to answer two questions: who is the primary now, and how do clients learn it? The first is the decision. The second is routing. Mixing them up is how teams end up with a perfect promotion and an application still talking to the dead host.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Three ways for an application to reach the current primary. Direct: the connection string lists db1, db2 and db3 with target_session_attrs read-write and libpq tries each host. Virtual IP: a floating address that the cluster manager moves to the new primary. Proxy: a load balancer such as HAProxy that health-checks each server and sends traffic only to the primary.">
    <defs><marker id="a1604-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="80" width="120" height="40" rx="6" /><text x="60" y="104">application</text></g>
    <g class="node node--muted"><rect x="250" y="10" width="200" height="36" rx="6" /><text x="350" y="32">multi-host string</text></g>
    <g class="node node--call"><rect x="250" y="82" width="200" height="36" rx="6" /><text x="350" y="104">virtual IP</text></g>
    <g class="node node--call"><rect x="250" y="154" width="200" height="36" rx="6" /><text x="350" y="176">proxy + health check</text></g>
    <g class="node node--ok"><rect x="570" y="80" width="170" height="40" rx="6" /><text x="655" y="104">current primary</text></g>
    <path class="edge" d="M120 92L250 30" marker-end="url(#a1604-arrow)" />
    <path class="edge" d="M120 100H250" marker-end="url(#a1604-arrow)" />
    <path class="edge" d="M120 108L250 170" marker-end="url(#a1604-arrow)" />
    <path class="edge" d="M450 28L570 90" marker-end="url(#a1604-arrow)" />
    <path class="edge" d="M450 100H570" marker-end="url(#a1604-arrow)" />
    <path class="edge" d="M450 172L570 110" marker-end="url(#a1604-arrow)" />
  </svg>
  <figcaption>Three ways to follow the primary; they differ in who needs to know about the failover</figcaption>
</figure>

| Method | Who finds the primary | Good | Watch out |
|---|---|---|---|
| Multi-host connection string | the client library, on every connect | no extra component; works across zones | every client and driver must support it; existing connections still need to be dropped |
| Virtual IP | the cluster manager moves the address | clients do not change | the address is bound to one network segment; the old holder must give it up (fencing) |
| Proxy or load balancer | a health check asks each server whether it is primary | one stable endpoint; can split read and write ports | the proxy is a component you must make highly available too |

## Multiple hosts in the connection string

libpq (and so `psql` and most drivers built on it) accepts a list of hosts and tries them in order. `target_session_attrs` says what a usable session looks like:

| Value | Accepts a session only if | Use for |
|---|---|---|
| `any` (default) | the connection works | single server |
| `read-write` | the server is not in hot standby and `default_transaction_read_only` is off | writers |
| `read-only` | the converse | readers |
| `primary` | the server is not in hot standby | writers, when you do not care about read-only defaults |
| `standby` | the server is in hot standby | readers |
| `prefer-standby` | a standby if any exists, else any server | readers that must survive losing all standbys |

After the failover of the previous modules, the primary is `db3`:

```
$ psql "postgresql://postgres@db1,db2,db3/shop?target_session_attrs=read-write" -c '\conninfo'
          Connection Information
      Parameter       |       Value       
----------------------+-------------------
 Database             | shop
 Client User          | postgres
 Host                 | db3
...
 Superuser            | on
 Hot Standby          | off
```

The same list with `target_session_attrs=standby` landed on `db1`, with `Hot Standby | on`. With `target_session_attrs=prefer-standby&load_balance_hosts=random` each new connection goes to a random host among the standbys (`load_balance_hosts` is how you spread reads over several). A session that cannot satisfy the attribute is refused, with a clear message:

```
$ psql "postgresql://postgres@db1/shop?target_session_attrs=read-write" -c 'select 1'
psql: error: connection to server at "db1" (172.25.0.2), port 5432 failed: session is read-only
```

Two limits to remember. The attribute is checked only when a connection is made, so existing connections to the old primary must be closed (stopping or fencing the old primary does that). And connection pools keep connections for a long time, so set the pool's maximum connection lifetime to a few minutes and test that it re-resolves after a failover. Add `connect_timeout` so a dead host costs seconds, not minutes.

Writing the URI form is covered in [Connecting]({{ site.baseurl }}{% link _db/01-03-connecting.md %}).

## Why not a script

The first idea is a script on the standby: "ping the primary, promote after three misses". It works in the demo and fails in production, for the reasons of the first module:

- It cannot tell a dead primary from a broken network between the two machines, so it promotes while the primary is alive and well.
- Nothing stops the old primary, so you get two primaries.
- Several standbys running the script promote at once.
- It has no memory of who was primary last, so a restarted old primary starts as primary again.

PostgreSQL itself does not detect the failure of a primary: its documentation leaves that to tools that integrate with the operating system, such as moving an IP address.

## A cluster manager

A cluster manager is a small agent on every database server plus a shared store that all agents trust. It does the decision (one leader, chosen by majority), the promotion, repointing the standbys, rewinding or rebuilding the old primary, and usually the routing hooks.

**Patroni** is the common choice for PostgreSQL. In its own words it is a template for HA PostgreSQL solutions in Python. The parts you need to know:

| Part | What it is |
|---|---|
| Patroni agent | one per PostgreSQL server; it starts, stops and promotes the local server |
| DCS (distributed configuration store) | etcd, Consul or ZooKeeper; holds the cluster state and decides the leader. It must run with 3 or 5 nodes to have a proper majority |
| Postgres nodes | independent of the DCS size: one primary and one standby is a valid, common cluster; you can add more standbys later |
| HAProxy or similar | Patroni ships a configuration that gives applications one endpoint for the leader |
| Replication | normal PostgreSQL streaming replication, asynchronous unless you configure synchronous mode |

Settings that matter on day one:

- `maximum_lag_on_failover` (bytes): a standby further behind than this will not be promoted, trading availability for lower data loss. Tune it to the RPO you wrote down.
- Synchronous mode if the RPO must be zero, with the commit-latency price that goes with it.
- Do not run applications as a superuser. An application that uses up the connection slots reserved for superusers can lock the cluster manager out, and failovers then go wrong.

Patroni's documentation also warns that a two-node cluster has no redundancy while the failed node is away, and recommends testing disk I/O, file limits, memory, CPU and virtualization contention, and killing individual PostgreSQL processes. It says not to test with `kill -9` on the postmaster, because that is not a failure real systems produce.

Other managers exist (repmgr, cloud services, Kubernetes operators). The pattern is always the same: a majority store, a leader lease, fencing, and a routing hook. Whatever you pick, run the drills of the last module against it.

> **Key idea:** Routing and deciding are separate jobs: give clients a list of hosts with `target_session_attrs=read-write` or a proxy, and let a cluster manager with a majority store choose the primary instead of a script.
