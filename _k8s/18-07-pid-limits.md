---
title: "PID limits"
order: 7
level: resources
summary: "Process IDs as a node resource: the kubelet's per-Pod limit, PIDs reserved for the system, the alpha per-Pod limit in v1.38, and why eviction is not enough."
topics: ["podPidsLimit", "pid reservation", "limits.pids", "fork bomb"]
takeaways:
  - "PIDs are a node resource of their own; a fork bomb can exhaust them with almost no memory used."
  - "Set `podPidsLimit` in the kubelet config to cap every Pod on the node, and reserve PIDs with `pid=N` in the reserved options."
  - "`limits.pids` in Pod-level `spec.resources` is alpha (`PerPodPIDLimit`) and can only tighten the node limit."
  - "At the cap the next fork fails, while `pid.available` eviction is only a sampled safety net."
---

## A resource nobody requests

Every process and every thread on a node takes a **process ID** (PID), and a node has only a fixed number of them. It is easy to run out of PIDs long before CPU or memory run low: a fork bomb, or a program that leaks threads, can exhaust the node's whole PID space with almost no memory used. Then the kubelet, the container runtime and the other Pods cannot start a process any more.

PIDs are therefore guarded by a limit of their own, a sibling of the CPU and memory limits. There is no scheduler request for PIDs: you cap them, and you set the cap on the node, usually by the administrator. The [Resource limits]({{ site.baseurl }}{% link _ctr/02-02-resource-limits.md %}) module of the Container & Kubernetes Security course shows the same cap on plain containers.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Pod PID limit</span><span class="stack-mode">per Pod</span></div>
    <ul><li>The most processes and threads all containers of one Pod may have together. A fork bomb stops here: new processes fail inside that Pod only.</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Node reservation</span><span class="stack-mode">system and Kubernetes daemons</span></div>
    <ul><li>PIDs held back for the operating system, the kubelet and the runtime, which Pods cannot take.</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Node total</span><span class="stack-mode">kernel pid_max</span></div>
    <ul><li>The hard ceiling of the whole machine. On some systems the default is low (for example 32768), so raise <code>/proc/sys/kernel/pid_max</code> if you run many Pods.</li></ul>
  </div>
  <figcaption>Three layers of PIDs: the Pod budget must fit inside what the node has left after the reservation</figcaption>
</figure>

## Limit PIDs per Pod on the node

The classic control is a **kubelet setting** that applies to every Pod on that node: the configuration field `podPidsLimit` or the command-line flag `--pod-max-pids`. Each node can have its own value.

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
podPidsLimit: 1000
```

A sizing example: a node whose operating system allows 262144 PIDs and that hosts fewer than 250 Pods can give every Pod a budget of 1000 without ever using up the node. You can overcommit PIDs like CPU and memory, with a higher risk. Either way a single Pod cannot take the whole machine down, and simple fork bombs stay inside their Pod.

## Reserve PIDs for the system

A per-Pod limit protects Pods from each other, but not the node agents: ten Pods that each use their full budget can still add up to everything. Hold some PIDs back with `pid=<number>` in the kubelet's `--system-reserved` (the operating system) and `--kube-reserved` (the Kubernetes daemons) options, in the same way as you reserve CPU or memory.

## Per-Pod limit in the Pod spec (alpha)

A Pod can ask for a tighter budget than the node's. This is **alpha in v1.38**, behind the `PerPodPIDLimit` feature gate, and **off by default**. When it is on (on the API server and on the kubelet, with nodes on cgroup v2), the field is `limits.pids` under the Pod-level `spec.resources`:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-batch
spec:
  resources:
    limits:
      pids: 512
  containers:
    - name: batch
      image: busybox:1.37
      command: ["sleep", "3600"]
```

| Rule | Detail |
|---|---|
| Where | only in `spec.resources.limits` of the Pod: not in a container, and there is no `requests.pids` |
| Range | an integer from 128 to 16384 |
| Shared | all containers in the Pod share the one limit |
| Interaction with the node limit | the kubelet applies the lower of the two: a Pod can only tighten the limit, never raise it |
| Over the node limit | the kubelet applies the node's limit and posts a `PIDLimitCapped` warning event on the Pod |
| No Pod limit | the node's `podPidsLimit` applies (nothing, if the node has `-1`) |
| Not part of the rest | `pids` does not change the QoS class, does not count in quotas, is not counted by the scheduler as a request, is not supported in a LimitRange, and cannot be changed by in-place resize |
| Where it runs | a node must use cgroup v2 and have the gate on, and the Pod cannot run on Windows |

> **Note:** a Pod that sets `limits.pids` is not placed on a node where the gate is off. The scheduler does not check the cgroup version, though, so such a Pod can still reach a cgroup v1 node, where the kubelet refuses it. A node that runs with `cgroupsPerQOS: false` creates no Pod cgroups and so does not enforce the limit at all, although it admits the Pod.

Because the effective limit depends on the node the Pod lands on, keep PID limits and reservations identical on all nodes of a pool.

## Eviction is not a limit

You can also make the kubelet evict Pods when free PIDs fall low, with the `pid.available` eviction signal (the Priority & eviction section covers node-pressure eviction). That is only a safety net: the signal is sampled from time to time and enforces nothing. A process-spawning loop can empty the node between two samples. The per-Pod and per-node PID limits are the real, hard cap: once a Pod reaches it, **the next fork inside that Pod fails**. What happens next depends on the application. It may crash and be restarted, or fail its probes, or just log errors. Other Pods and the system keep their PIDs.

| Control | Kind | Effect when exceeded |
|---|---|---|
| `podPidsLimit` / `--pod-max-pids` | kubelet, every Pod on the node | new processes in that Pod fail |
| `limits.pids` | per Pod, alpha | same, with a tighter value |
| `pid=N` in system/kube reserved | node, held back from Pods | Pods cannot take those PIDs |
| `pid.available` eviction | node, soft or hard thresholds | Pods may be evicted, but PIDs are not capped |

> **Key idea:** PIDs are a node resource that has its own cap: set `podPidsLimit` on the kubelet, reserve PIDs for the system and, from alpha v1.38 with `PerPodPIDLimit`, tighten it per Pod with `spec.resources.limits.pids`; eviction on `pid.available` is a safety net, not a limit.
