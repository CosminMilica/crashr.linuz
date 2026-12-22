---
title: "Running swap"
order: 7
level: node-resources
summary: "The risks of swap on a node and the practices that contain them: eviction thresholds, a dedicated fast disk, encryption, taints, protecting system daemons and the metrics that show swap use."
topics: ["eviction", "vm.min_free_kbytes", "kubectl top --show-swap", "swap taint"]
takeaways:
  - "Swap makes a node less predictable, and the scheduler cannot see it, so taint and label swap nodes."
  - "Use a fast, dedicated, encrypted disk, and keep the control plane without swap."
  - "Protect system daemons with `io.latency` on the system slice or `memory.swap.max=0`."
  - "Put eviction thresholds slightly below `vm.min_free_kbytes`, read from `/proc/sys/vm/min_free_kbytes`."
  - "Watch swap with `kubectl top nodes --show-swap` and the `node_swap_usage_bytes` and `container_swap_usage_bytes` metrics."
---

## What you give up

Swap makes a node less predictable. Reading a page back from disk can be orders of magnitude slower than reading RAM, and the Pods that stay in memory can push others into swap, so noisy neighbours get worse. The scheduler does not count swap, because Pods request `memory`, not swap, so it may pack a node as if the swap were not there. And the speed of the swap device decides everything: a cloud VM with throttled IOPS makes swapping painful, an NVMe disk much less so.

## Practices

| Practice | Why |
|---|---|
| **Taint the swap nodes** (and give them a label) | the scheduler cannot see swap, so keep ordinary Pods away; only Pods that tolerate the taint land on swap nodes. The taint and toleration rules are in the Scheduling section |
| **Keep the control plane without swap** | it mostly runs `Guaranteed` Pods, and swapping critical services hurts performance |
| **Use a fast, dedicated disk** | on a shared disk, swap traffic can starve the kubelet, the container runtime and systemd of I/O. Prefer an SSD; a spinning disk leads to thrashing |
| **Encrypt the swap** | memory pages can contain secrets. Encryption is an operating system task, not a kubelet one: you provision it |
| **Give system daemons I/O priority** | set `io.latency` on the system slice (or a dedicated cgroup) so that swapping does not slow them |
| **Stop system daemons from swapping** | if daemons or the kubelet get slow, set `memory.swap.max=0` on the system slice's cgroup |

The cgroup files are explained in the [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) lesson, and the sysctl `vm.swappiness` in [Memory tuning]({{ site.baseurl }}{% link _perf/07-10-memory-tuning.md %}).

## Eviction thresholds

Without swap you set the kubelet's eviction thresholds a little below the node's memory, so Pods are evicted **before** the kernel's out-of-memory killer fires. The OOM killer knows nothing about QoS classes or priorities, the kubelet does.

With swap it is subtler. The kernel starts to reclaim memory aggressively, swapping pages out, when free memory falls to `vm.min_free_kbytes`. Think of three levels, from full to empty:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="As free memory falls on a swap node, three events happen in order. First the kernel starts to swap at vm.min_free_kbytes. Slightly lower, the kubelet starts to evict Pods. Finally, if memory runs out anyway, the kernel OOM killer fires.">
    <defs><marker id="evi-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0 L10 5 L0 10 z"/></marker></defs>
    <text class="edge-label" x="350" y="18">free memory falls</text>
    <g class="node node--ok"><rect x="10" y="40" width="200" height="56" rx="6"/><text x="110" y="68">kernel swaps</text></g>
    <g class="node node--call"><rect x="250" y="40" width="200" height="56" rx="6"/><text x="350" y="68">kubelet evicts</text></g>
    <g class="node node--muted"><rect x="490" y="40" width="200" height="56" rx="6"/><text x="590" y="68">OOM killer</text></g>
    <path class="edge" d="M210 68 L250 68" marker-end="url(#evi-arrow)"/>
    <path class="edge" d="M450 68 L490 68" marker-end="url(#evi-arrow)"/>
    <text class="edge-label" x="350" y="126">set the eviction threshold just below vm.min_free_kbytes</text>
  </svg>
  <figcaption>Evict only after the kernel has had a chance to swap, and before it has to kill</figcaption>
</figure>

If the eviction threshold is above the kernel's level, Pods are evicted before anything is swapped, and swap never helps. If it is far below, the node can run dry and the OOM killer decides. The recommendation is to put the threshold **slightly below** the `vm.min_free_kbytes` value, which you read on the node from `/proc/sys/vm/min_free_kbytes`.

## Unused swap

Under `LimitedSwap` some swap is always left unused: `Guaranteed` Pods get none, and the share that would match their memory request stays free. This is a risk when many Pods are not eligible, and a benefit because the leftover is the reserve for system daemons and the kubelet.

## Seeing swap

| What | Where |
|---|---|
| Node swap in use | metric `node_swap_usage_bytes` on the kubelet's `/metrics/resource` |
| Container swap in use and limit | `container_swap_usage_bytes`, `container_swap_limit_bytes` on `/metrics/resource` |
| Physical swap of the machine | cAdvisor metric `machine_swap_bytes` |
| Per-node capacity | field `.status.nodeInfo.swap.capacity` of the Node; unset (shown as `<unknown>`) means no swap or unknown |
| Human view | `kubectl top nodes --show-swap` and `kubectl top pods --show-swap` |

The `/stats/summary` endpoint of the kubelet carries the same numbers for autoscalers. The `top` commands add a swap column:

```
NAME       CPU(cores)   CPU(%)   MEMORY(bytes)   MEMORY(%)   SWAP(bytes)    SWAP(%)
worker-1   1m           10%      2Mi             10%         1Mi            0%
worker-2   5m           10%      6Mi             10%         2Mi            0%
worker-3   3m           10%      4Mi             10%         <unknown>      <unknown>
```

The Node Feature Discovery add-on can also label the nodes that have swap with `feature.node.kubernetes.io/memory-swap`, which you can use as a node selector.

> **Key idea:** Swap makes memory less predictable and the scheduler cannot see it, so run it only on tainted nodes with a fast, encrypted, dedicated disk, set eviction thresholds just below `vm.min_free_kbytes`, and watch it with the swap metrics and `kubectl top --show-swap`.
