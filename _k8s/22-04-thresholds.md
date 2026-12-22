---
title: "Thresholds"
order: 4
level: eviction
summary: "Soft and hard eviction thresholds in the KubeletConfiguration, their grace periods, the defaults and the merge trap, minimum reclaim, and how to leave room for the system."
topics: ["evictionHard", "evictionSoft", "evictionMinimumReclaim", "KubeletConfiguration"]
takeaways:
  - "A threshold is written as signal, `<`, quantity, such as `memory.available<1Gi`; use a literal or a percentage, not both."
  - "Soft thresholds wait for a grace period and shut Pods down gracefully; hard thresholds evict at once with no grace."
  - "Soft thresholds need a grace period or the kubelet will not start, and `evictionMaxPodGracePeriod` caps the Pod's own grace."
  - "Listing any hard signal in `evictionHard` zeroes the ones you leave out; list all or set `mergeDefaultEvictionSettings: true`."
  - "Reserve memory with `systemReserved` plus the threshold so Pod requests cannot fill the node to the eviction line."
---

## Threshold syntax

A **threshold** compares a signal with an amount. It is written `signal<quantity`, for example `memory.available<1Gi` or `nodefs.available<10%`. Use a literal or a percentage for one signal, not both. On a 10 GiB node, `memory.available<10%` and `memory.available<1Gi` mean the same.

There are two kinds, and the difference is how long the kubelet waits.

## Soft and hard

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="Two lanes. Soft lane: the soft threshold is crossed, the kubelet waits for the grace period while the condition holds, then it evicts Pods with a capped termination grace period; if the signal recovers during the wait, nothing happens. Hard lane: the hard threshold is crossed and the kubelet evicts Pods at once with no grace period.">
    <defs><marker id="thr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 32H232" marker-end="url(#thr-head)" />
    <path class="edge" d="M452 32H532" marker-end="url(#thr-head)" />
    <path class="edge" d="M152 128H532" marker-end="url(#thr-head)" />
    <text class="edge-label" x="192" y="18">crossed</text>
    <text class="edge-label" x="492" y="18">held</text>
    <text class="edge-label" x="342" y="114">crossed</text>
    <g class="node node--muted"><rect x="2" y="12" width="150" height="40" rx="8" /><text x="77" y="32">soft limit</text></g>
    <g class="node node--call"><rect x="234" y="12" width="218" height="40" rx="8" /><text x="343" y="32">wait: grace period</text></g>
    <g class="node node--ok"><rect x="534" y="12" width="204" height="40" rx="8" /><text x="636" y="32">evict, capped grace</text></g>
    <g class="node node--muted"><rect x="2" y="108" width="150" height="40" rx="8" /><text x="77" y="128">hard limit</text></g>
    <g class="node node--ok"><rect x="534" y="108" width="204" height="40" rx="8" /><text x="636" y="128">evict now, 0s</text></g>
    <text class="edge-label" x="343" y="76">recovers during the wait: nothing happens</text>
  </svg>
  <figcaption>A soft threshold gives the node time to recover; a hard threshold acts immediately</figcaption>
</figure>

| | Soft threshold | Hard threshold |
|---|---|---|
| reaction | evicts only if the signal stays past the threshold for the grace period | evicts the moment the threshold is met |
| Pod shutdown | graceful, capped by `evictionMaxPodGracePeriod` | none: grace period `0s` |
| needs a grace period | yes: without one the kubelet will not start | no |
| use it for | an early warning where a clean shutdown is possible | the last line of defence before the kernel OOM killer |

If you set a soft threshold and a maximum Pod grace period, the Pod gets the **smaller** of that cap and its own `terminationGracePeriodSeconds`. With soft thresholds but no cap, the kubelet kills evicted Pods immediately, so set `evictionMaxPodGracePeriod`.

The node condition (`MemoryPressure` and the others) is set as soon as either kind is met, whatever the grace period says.

## The settings

These are fields of the kubelet's configuration file, a `KubeletConfiguration`, not API objects you apply with kubectl:

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
evictionHard:
  memory.available: "500Mi"
  nodefs.available: "10%"
  imagefs.available: "15%"
evictionSoft:
  memory.available: "1Gi"
evictionSoftGracePeriod:
  memory.available: "1m30s"
evictionMaxPodGracePeriod: 30
evictionMinimumReclaim:
  memory.available: "200Mi"
```

| Field | Value | Meaning |
|---|---|---|
| `evictionHard` | signal to threshold | hard thresholds |
| `evictionSoft` | signal to threshold | soft thresholds |
| `evictionSoftGracePeriod` | signal to duration | how long each soft threshold must hold |
| `evictionMaxPodGracePeriod` | seconds | cap on the Pod's grace period for a soft eviction |
| `evictionMinimumReclaim` | signal to amount | keep freeing until this much extra is available |
| `evictionPressureTransitionPeriod` | duration | how long to wait before clearing a condition (default 5m) |
| `mergeDefaultEvictionSettings` | boolean | keep the defaults for hard thresholds you did not list |

### Defaults, and a trap

If you set nothing, the kubelet uses these hard thresholds:

| Signal | Default |
|---|---|
| `memory.available` | `<100Mi` (Linux) |
| `nodefs.available` | `<10%` |
| `imagefs.available` | `<15%` |
| `nodefs.inodesFree` | `<5%` (Linux) |
| `imagefs.inodesFree` | `<5%` (Linux) |

> **Note:** The defaults apply only while you leave `evictionHard` alone. As soon as you list **any** hard signal, the ones you leave out are set to **zero**, which means "never evict on this". Either list every signal you care about, or set `mergeDefaultEvictionSettings: true` so the missing ones keep their defaults.

The `containerfs` thresholds follow whichever filesystem it shares (`nodefs` or `imagefs`); custom values for them are ignored with a warning.

## Minimum reclaim

Evicting one Pod may free only a little, and the signal may sit right at the threshold, so the kubelet evicts again a few seconds later. `evictionMinimumReclaim` makes it keep going until a margin has been freed. With `evictionHard: nodefs.available: "1Gi"` and a minimum reclaim of `500Mi` for the same signal, the kubelet stops only when `nodefs.available` reaches 1.5 GiB. The default is `0` for every resource.

## Leave room for the system

The kubelet, the container runtime and the kernel also need memory. If the scheduler is allowed to fill the node with Pod requests up to the last byte, Pods working normally can push `memory.available` below the threshold and the node evicts them right after they start. The fix is to reserve capacity for the system with `systemReserved` (and `kubeReserved`), so the scheduler plans for less than the full machine.

Worked example, a node with 20 GiB of memory where you want 10% for system daemons and a hard threshold of 500Mi:

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
evictionHard:
  memory.available: "500Mi"
systemReserved:
  memory: "2560Mi"
```

The reservation is 10% of the machine (2 GiB) plus the eviction threshold (500 MiB). The node then reaches the threshold only if a Pod uses more than it requested or if the system uses more than its share, which are exactly the cases you want eviction for.

> **Key idea:** A soft threshold waits for a grace period and stops Pods gracefully, a hard threshold acts at once with no grace; list every hard signal you need (or merge the defaults) and reserve memory for the system so the scheduler cannot fill the node to the eviction line.
