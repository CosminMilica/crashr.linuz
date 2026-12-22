---
title: "Choosing victims"
order: 5
level: eviction
summary: "What the kubelet frees before evicting, how it ranks Pods (usage over requests, then priority), how it sorts for disk pressure, and where the kernel OOM killer takes over."
topics: ["eviction order", "oom_score_adj", "static Pod", "minimum reclaim"]
takeaways:
  - "Before evicting any Pod the kubelet reclaims dead containers and unused images; only then does it start on Pods."
  - "Victims are ranked by usage above request first, then priority, then size of the excess; QoS class is not an input."
  - "A high-priority Pod over its request goes before a Guaranteed Pod within it; priority does not excuse excess."
  - "For inodes and PIDs there are no requests, so the kubelet ranks by relative priority alone."
  - "If memory runs out before the kubelet reacts, the OOM killer takes one container, using `oom_score_adj` derived from QoS."
---

## First, free what is not a Pod

Before it evicts anything that belongs to a user, the kubelet tries to reclaim node-level resources. For disk pressure that means:

| Node layout | The kubelet frees |
|---|---|
| only `nodefs` | dead Pods and containers, then unused images |
| separate `imagefs` | `nodefs` over the threshold: dead containers; `imagefs` over the threshold: all unused images |
| `imagefs` and `containerfs` | `containerfs` over the threshold: dead containers; `imagefs` over the threshold: all unused images |

Only if the signal is still past the threshold does it start evicting Pods.

## The ranking

The kubelet orders candidate Pods by three things, in this order:

1. is the Pod's usage of the starved resource **above its request**?
2. the Pod's **priority**
3. how far its usage is above its request

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 138" role="img" aria-label="The eviction ranking. A decision box asks whether the Pod's usage of the starved resource is above its request. If yes, the Pod goes into the group evicted first, ranked by lowest priority and then by the largest excess. If no, the Pod goes into the group evicted last, ranked by lowest priority.">
    <defs><marker id="vic-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M212 52L298 32" marker-end="url(#vic-head)" />
    <path class="edge" d="M212 84L298 104" marker-end="url(#vic-head)" />
    <text class="edge-label" x="250" y="26">yes</text>
    <text class="edge-label" x="250" y="118">no</text>
    <g class="node node--call"><rect x="2" y="38" width="210" height="60" rx="8" /><text x="107" y="58">usage above</text><text x="107" y="80">its request?</text></g>
    <g class="node node--proc"><rect x="300" y="2" width="438" height="60" rx="8" /><text x="519" y="22">evicted first</text><text x="519" y="44">lowest priority, then largest excess</text></g>
    <g class="node node--ok"><rect x="300" y="74" width="438" height="60" rx="8" /><text x="519" y="94">evicted last</text><text x="519" y="116">lowest priority first</text></g>
  </svg>
  <figcaption>Going over your request makes a Pod a candidate; priority orders the candidates within each group</figcaption>
</figure>

The QoS class is not an input. It only predicts the order for memory: BestEffort Pods have no request, so they are always over it, and Burstable Pods are over it when they use more than they asked for. Guaranteed Pods have requests equal to limits, so they use at most their request. The class means nothing for disk: QoS does not apply to ephemeral-storage requests.

A worked case, memory pressure with four Pods:

| Pod | Class | Priority | Memory request | Using | Over request? |
|---|---|---|---|---|---|
| `scratch` | BestEffort | 0 | none | 300Mi | yes |
| `report` | Burstable | 1000 | 500Mi | 900Mi | yes, by 400Mi |
| `checkout` | Burstable | 100000 | 500Mi | 1200Mi | yes, by 700Mi |
| `db` | Guaranteed | 100000 | 1Gi | 1Gi | no |

The order is `scratch`, `report`, `checkout`, then `db`. Notice that `checkout` has a high priority and is still evicted before `db`: a Pod that goes beyond its request puts the node at risk, and priority does not excuse it. The reverse also holds: a low-priority Pod that stays within its request is not evicted for another Pod's excess.

> **Note:** A Pod using less than its requests is evicted only when system daemons use more than the room reserved for them (`systemReserved`, `kubeReserved`) and nothing else is left to remove. Even then, the lowest priority goes first.

### Disk, inodes and PIDs

For disk the kubelet ranks the Pods that use the most of the starved filesystem, with these definitions of "usage":

| Layout | If this triggers eviction | Pods are sorted by |
|---|---|---|
| `nodefs` and `imagefs` are one | `nodefs` | total disk use: local volumes, logs and writable layers |
| separate `imagefs` | `nodefs` | local volumes and logs of all containers |
| separate `imagefs` | `imagefs` | writable layer use of all containers |
| `imagefs` and `containerfs` split | `containerfs` | local volumes, logs and writable layers |
| `imagefs` and `containerfs` split | `imagefs` | the disk use of each Pod's images |

Inodes and process IDs have no requests, so for `inodesFree` and `pid.available` the kubelet uses relative priority alone.

## Two special cases

**Static Pods.** The kubelet may evict a static Pod, and then recreates it, since a static Pod is a standing instruction to run on that node. Static Pods cannot use `priorityClassName`; to protect one, set `spec.priority` in its manifest. A low-priority static Pod on a pressured node may not get its room back.

**DaemonSet Pods.** Priority is a main input, so a daemon you cannot lose should name a high `priorityClassName`. A daemon that may only run when there is room can keep the default or a lower class.

## When the kernel decides

Eviction needs the kubelet to notice in time. If memory runs out first, the Linux OOM killer acts. The kubelet helps the kernel pick well by setting `oom_score_adj` on each container from the Pod's QoS class:

| QoS class | `oom_score_adj` |
|---|---|
| Guaranteed | -997 |
| BestEffort | 1000 |
| Burstable | between 2 and 999, lower for a larger memory request |

For Burstable it is `min(max(2, 1000 - 1000 × memory request / machine memory), 999)`. Containers in Pods with the `system-node-critical` priority also get -997. The killer adds this to a score based on the container's share of memory and kills the highest. In practice: containers in low-QoS Pods that use a lot more memory than they requested die first.

| | Evicted by the kubelet | OOM killed by the kernel |
|---|---|---|
| unit removed | the whole Pod | one container |
| after it | Pod phase `Failed`, replaced by its controller | the kubelet restarts the container per `restartPolicy` |
| who chose it | rank by requests and priority | highest OOM score |

## Known problems

- **Late detection.** A fast memory spike can beat the kubelet's polling, so the OOM killer still runs. Reserving memory for the system with `systemReserved` and `kubeReserved` helps if you do not need extreme utilization.
- **Cached files count as used.** The kubelet treats recently used file cache (`active_file`) as memory that cannot be freed. A container that reads and writes a lot of block-backed local storage can look like it is using a great deal of memory and trigger `MemoryPressure`. Setting its memory request equal to its limit, at a measured value, is the documented workaround.

> **Key idea:** The kubelet frees images and dead containers first, then evicts Pods that exceed their request on the starved resource (lowest priority first, then largest excess), and only last the Pods within their requests; if memory runs out before it reacts, the kernel OOM killer takes single containers instead.
