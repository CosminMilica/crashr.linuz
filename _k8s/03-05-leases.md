---
title: "Leases"
order: 5
level: architecture
summary: "The Lease object as a cheap shared lock: node heartbeats, leader election for control plane components, API server identity, coordinated leader election and Leases for your own software."
topics: ["Lease", "leader election", "heartbeat", "LeaseCandidate"]
takeaways:
  - "A Lease holds `holderIdentity`, `renewTime` and `leaseDurationSeconds`; what expired or leader means is up to the reader."
  - "A node heartbeat is an update of the `renewTime` of a Lease named after the node in `kube-node-lease`."
  - "Replicas race to update one Lease; optimistic concurrency via `resourceVersion` lets only one win and become leader."
  - "The leader renews before expiry; if it stops, the Lease expires and a standby takes over."
  - "Each API server publishes a Lease named `apiserver-` plus a hash of its hostname, so give each a unique hostname."
---

## A lock with a timer

Distributed systems often need a **lease**: a way to hold a shared resource, or to be "the one who acts", and to coordinate with the other members of a set. Kubernetes models this as the **Lease** object, in the `coordination.k8s.io` API group. Two system-critical features rest on it: node heartbeats and leader election of control plane components.

```yaml
apiVersion: coordination.k8s.io/v1
kind: Lease
metadata:
  name: shop-worker
  namespace: shop
spec:
  holderIdentity: shop-worker-6d8f9c7b5-x2k4q
  leaseDurationSeconds: 15
  acquireTime: "2026-12-14T09:00:00.000000Z"
  renewTime: "2026-12-14T09:03:30.000000Z"
  leaseTransitions: 2
```

| Field | Meaning |
|---|---|
| `holderIdentity` | who holds the lease now, for example a Pod name or a hostname-based string |
| `acquireTime` | when the holder took it |
| `renewTime` | the holder's latest renewal |
| `leaseDurationSeconds` | how long the lease is valid; a candidate waits this long, plus a small grace period, before trying to take an expired one |
| `leaseTransitions` | how many times the lease has changed hands |

The object is only a record. The meaning, "this lease has expired" or "I am the leader", is the logic of whoever reads it.

## Node heartbeats

Every Node has a Lease with the same name in the `kube-node-lease` namespace. Each kubelet heartbeat is an **update** of this Lease's `spec.renewTime`. The control plane reads that timestamp to decide whether the node is available. The node controller that acts on missed heartbeats is in the Nodes module.

## Leader election

A highly available control plane runs several copies of `kube-controller-manager` and `kube-scheduler`. Two active copies would fight each other, so only one acts at a time while the others wait. The one that acts is the **leader**, chosen with a Lease.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Leader election with a Lease in five steps. Step 1: the lease is missing or expired. Step 2: all candidate instances try to update it with their own identity. Step 3: only one update is accepted, because of the object's resourceVersion; that instance is the leader. Step 4: the leader renews the lease before it runs out. If the leader crashes or is cut off, step 5: renewals stop, the lease expires, and the loop starts again at step 1.">
    <defs><marker id="lease-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M240 45H300" marker-end="url(#lease-head)" />
    <path class="edge" d="M520 45H570" marker-end="url(#lease-head)" />
    <path class="edge" d="M655 70V130" marker-end="url(#lease-head)" />
    <path class="edge" d="M570 155H520" marker-end="url(#lease-head)" />
    <path class="edge" d="M300 155H125V72" marker-end="url(#lease-head)" />
    <text class="edge-label" x="545" y="145">stops</text>
    <text class="edge-label" x="212" y="143">lease expires</text>
    <g class="node node--muted"><rect x="10" y="20" width="230" height="50" rx="8" /><text x="125" y="45">1 lease expired</text></g>
    <g class="node node--proc"><rect x="300" y="20" width="220" height="50" rx="8" /><text x="410" y="45">2 candidates update</text></g>
    <g class="node node--ok"><rect x="570" y="20" width="180" height="50" rx="8" /><text x="660" y="45">3 one update wins</text></g>
    <g class="node node--ok"><rect x="570" y="130" width="180" height="50" rx="8" /><text x="660" y="155">4 leader renews</text></g>
    <g class="node node--call"><rect x="300" y="130" width="220" height="50" rx="8" /><text x="410" y="155">5 renewals stop</text></g>
  </svg>
  <figcaption>The lease is a timer: the leader must keep proving it is alive, and silence hands the job to someone else</figcaption>
</figure>

How the race is won: when the Lease does not exist or has expired (the current time is later than `renewTime` plus `leaseDurationSeconds`), every candidate tries to update it with its own identity. Kubernetes uses **optimistic concurrency** through the object's `resourceVersion`, so concurrent updates conflict and only one is accepted. That instance is the leader. It renews by updating `renewTime`, for example every half of `leaseDurationSeconds`, which keeps it from conflicting with expiry. If it crashes, is cut off or stops renewing, the lease expires, the standbys notice and elect a new leader. At every moment only one instance does the work, and the others watch the Lease and wait.

### Two refinements for the controller manager

Both are alpha and behind feature gates that are off by default.

| Feature gate | What changes |
|---|---|
| `ControllerManagerReleaseLeaderElectionLockOnExit` (alpha since v1.36) | `kube-controller-manager` gives up its lock when leadership ends, instead of waiting for the lease to run out, so a new leader is elected faster |
| `LeaderElectionRecovery` (alpha in v1.38) | if the controller manager cannot renew its Lease (for example when the API server or etcd is down), it does not exit. It stops its controllers from writing and keeps trying; when a renewal finally works, the controllers write again with no restart, reusing their informer caches. If another instance takes the lease, it exits. By default it retries forever; `--leader-elect-recovery-deadline` sets a limit |

The `cloud-controller-manager` still exits when it fails to renew, and recovery does not apply when coordinated leader election is on.

## Coordinated leader election

Plain leader election lets any healthy instance win. During an upgrade that can be a problem, because the control plane must keep to the version skew rules. **Coordinated leader election** picks the leader by a rule, and it is beta since v1.33, but off by default.

- It needs the `CoordinatedLeaderElection` feature gate on the API server, and the `coordination.k8s.io/v1beta1` API group enabled. Both are set with flags: `--feature-gates="CoordinatedLeaderElection=true"` and `--runtime-config="coordination.k8s.io/v1beta1=true"`.
- When both are on, `kube-controller-manager` and `kube-scheduler` use it automatically.
- Each candidate registers a **LeaseCandidate** object, with its identity, binary version and emulation version. The candidates then coordinate through a shared Lease, and the control plane makes sure exactly one wins.
- The only built-in strategy is `OldestEmulationVersion`: the lowest emulation version first, then binary version, then creation timestamp.

Emulation versions are explained in the Mixed versions module.

## API server identity

Every `kube-apiserver` publishes a Lease in the `kube-system` namespace, named `apiserver-` followed by a SHA-256 hash of its hostname. The Lease has no job on its own; it lets clients discover how many API servers run, and it prepares for features that need the API servers to coordinate. This is beta since v1.26 and on by default; you can switch it off with the `APIServerIdentity` feature gate.

```
$ kubectl -n kube-system get lease -l apiserver.kubernetes.io/identity=kube-apiserver
```

Give each API server a hostname that is unique in the cluster. A new instance with the same hostname takes over the existing Lease under a new holder identity rather than creating another one. Leases of API servers that no longer exist are removed by newer API servers after an hour.

## Leases for your own software

Your own workloads can use Leases: a custom controller with several replicas, where only one should do some job, can elect its leader through a Lease. Two rules keep this clean:

- Name the Lease after the product or component, so it is clearly linked to it: `example-foo` for a component called Example Foo.
- If several instances of your component could be deployed in one cluster, add a prefix or a hash of something unique (for example the Deployment name) so Leases do not collide. Different software products must never fight over one Lease.

> **Key idea:** a Lease is a small object with a holder and a timer: nodes renew one as a heartbeat, and control plane components race to update one so that exactly one replica leads at a time.
