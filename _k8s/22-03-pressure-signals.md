---
title: "Pressure signals"
order: 3
level: eviction
summary: "How the kubelet watches memory, disk, inodes and PIDs, the eviction signals it computes, the node conditions and taints they produce, and how it avoids flapping."
topics: ["node-pressure eviction", "eviction signals", "MemoryPressure", "DiskPressure"]
takeaways:
  - "Node-pressure eviction is the kubelet protecting its own node, before the kernel OOM killer takes out something random."
  - "It ignores PodDisruptionBudgets and `terminationGracePeriodSeconds`, unlike API-initiated eviction, which honours both."
  - "Signals like `memory.available` and `nodefs.available` become `MemoryPressure`, `DiskPressure` or `PIDPressure` conditions."
  - "The scheduler reads taints, not conditions: pressure becomes a `NoSchedule` taint, and non-BestEffort Pods tolerate memory taints."
  - "The condition stays for `eviction-pressure-transition-period` (5m) to prevent flapping around a threshold."
---

## A node protecting itself

Preemption is the scheduler making room. The opposite case is a node running **out** of something. If Pods use more memory or disk than the machine has, the node itself becomes unstable, and the kernel's OOM killer may take out the kubelet or a random process. So the **kubelet** watches the node and, when a resource gets low, removes Pods before the kernel has to.

This is called **node-pressure eviction**. It is a different mechanism from the API-initiated eviction that `kubectl drain` uses (a later module). The differences that matter:

| | Node-pressure eviction | API-initiated eviction |
|---|---|---|
| who decides | the kubelet, for its own node | any client that calls the Eviction API |
| PodDisruptionBudgets | ignored | honoured |
| `terminationGracePeriodSeconds` | ignored (a smaller cap applies, see the next module) | honoured |
| result for the Pod | phase `Failed`, then replaced by its controller | deleted gracefully |

The Pod is not repaired in place. Its phase becomes `Failed` and, if a Deployment or StatefulSet owns it, the control plane creates a new Pod, which the scheduler places on a node that has room.

## Signals

The kubelet turns what it sees on the node into numbers called **eviction signals**:

| Signal | What it measures |
|---|---|
| `memory.available` | node memory capacity minus the working set |
| `nodefs.available` | free space on the node's main filesystem |
| `nodefs.inodesFree` | free inodes on the main filesystem (Linux) |
| `imagefs.available`, `imagefs.inodesFree` | the same for the image filesystem |
| `containerfs.available`, `containerfs.inodesFree` | the same for the container writable-layer filesystem |
| `pid.available` | the maximum number of process IDs minus the number in use (Linux) |

Each signal takes a literal amount (`1Gi`) or a percentage of its total capacity.

On Linux, `memory.available` is computed from the cgroup memory statistics, not from tools like `free -m`, and it leaves out the file cache that the kernel can drop easily (`inactive_file`). On nodes with hugepages, the kubelet subtracts the hugepage capacity too, so reserved hugepage memory does not hide real pressure (`HugepageAwareEviction`, beta since v1.37, on by default).

### Which filesystem is which

| Name | Holds |
|---|---|
| `nodefs` | the main disk: `/var/lib/kubelet`, `emptyDir` volumes (not memory-backed), Pod logs |
| `imagefs` | optional: the container runtime's image layers; if there is no `containerfs`, the writable layers too |
| `containerfs` | optional: writable layers of containers, so `imagefs` can hold only images |

These are names the kubelet uses, not always three disks. On a plain node all three are the same filesystem. `containerfs` needs the `KubeletSeparateDiskGC` feature gate (beta since v1.31, on by default) and, in this release, a runtime that supports it: only CRI-O 1.29 or higher.

## From signal to node condition

When a signal crosses a threshold, the kubelet marks the node with a **condition**:

| Condition | Signals behind it |
|---|---|
| `MemoryPressure` | `memory.available` |
| `DiskPressure` | any `nodefs`, `imagefs` or `containerfs` signal |
| `PIDPressure` | `pid.available` |

The control plane then turns the condition into a **taint** with the effect `NoSchedule`, so the scheduler stops sending new Pods to the node. The scheduler reads taints, not conditions.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 148" role="img" aria-label="From signal to eviction. The kubelet reads a signal such as memory.available, compares it with a threshold, sets a node condition such as MemoryPressure, and the control plane adds a NoSchedule taint such as node.kubernetes.io/memory-pressure. If the threshold is still met after reclaiming, the kubelet evicts Pods.">
    <defs><marker id="sig-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 30H190" marker-end="url(#sig-head)" />
    <path class="edge" d="M362 30H380" marker-end="url(#sig-head)" />
    <path class="edge" d="M552 30H570" marker-end="url(#sig-head)" />
    <path class="edge" d="M277 58V98" marker-end="url(#sig-head)" />
    <g class="node node--muted"><rect x="2" y="2" width="170" height="56" rx="8" /><text x="87" y="22">signal</text><text x="87" y="42">memory.available</text></g>
    <g class="node node--call"><rect x="192" y="2" width="170" height="56" rx="8" /><text x="277" y="22">threshold met</text><text x="277" y="42">soft or hard</text></g>
    <g class="node node--call"><rect x="382" y="2" width="170" height="56" rx="8" /><text x="467" y="22">node condition</text><text x="467" y="42">MemoryPressure</text></g>
    <g class="node node--proc"><rect x="572" y="2" width="168" height="56" rx="8" /><text x="656" y="22">NoSchedule taint</text><text x="656" y="42">memory-pressure</text></g>
    <g class="node node--ok"><rect x="162" y="100" width="230" height="40" rx="8" /><text x="277" y="120">reclaim, then evict Pods</text></g>
    <text class="edge-label" x="370" y="84">kubelet</text>
    <text class="edge-label" x="656" y="84">control plane</text>
  </svg>
  <figcaption>One threshold drives both effects: the node is closed to new Pods, and the kubelet starts freeing resources</figcaption>
</figure>

The full taint keys are `node.kubernetes.io/memory-pressure`, `node.kubernetes.io/disk-pressure` and `node.kubernetes.io/pid-pressure`. Two rules soften them: every Pod that is not BestEffort automatically gets a toleration for `memory-pressure` (so a node short of memory still accepts Pods that can cope with it, but no new BestEffort ones), and DaemonSet Pods tolerate the pressure taints so a daemon is not locked out.

To see the conditions on a node:

```
kubectl describe node worker-1
```

and read the **Conditions** table (`MemoryPressure`, `DiskPressure`, `PIDPressure`, `Ready`).

## Timing

| Setting | Default | Meaning |
|---|---|---|
| `housekeeping-interval` | `10s` | how often the kubelet checks the thresholds |
| `nodeStatusUpdateFrequency` | `10s` | how often it reports the node conditions |
| `eviction-pressure-transition-period` | `5m` | how long a condition stays set before it may flip back |

The last one prevents flapping. If a node hovers around a soft threshold, the condition would otherwise toggle between true and false, and with it the taint and the eviction decisions. With the transition period the kubelet waits five minutes before it clears the condition.

> **Note:** Because the kubelet polls, a memory spike inside the 10 seconds can reach the kernel OOM killer before the kubelet sees it. The kubelet setting `kernelMemcgNotification` asks the kernel to notify it the moment a threshold is crossed.

> **Key idea:** The kubelet turns node resources into eviction signals, compares them with thresholds, publishes the result as a MemoryPressure, DiskPressure or PIDPressure condition (which becomes a NoSchedule taint), and ignores PodDisruptionBudgets when it evicts.
