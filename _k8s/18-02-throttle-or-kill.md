---
title: "Throttle or kill"
order: 2
level: resources
summary: "What happens when a container hits its limit: CPU is throttled and the container lives on, memory is a kill, and how to read an OOMKilled container."
topics: ["CPU throttling", "OOMKilled", "exit code 137", "memory-backed emptyDir"]
takeaways:
  - "Over its CPU limit a container is throttled and keeps running, even when the node has idle cores."
  - "Over its memory limit it is OOM-killed (`OOMKilled`, exit code 137) and restarted if the restart policy allows."
  - "A container holding more memory than its request is first in line for eviction when the node runs short."
  - "An `emptyDir` with `medium: Memory` counts as container memory, so give it a `sizeLimit`."
  - "One container without a limit leaves the whole Pod uncapped for that resource."
---

## Two limits, two failure modes

CPU and memory are enforced in different ways, because they behave differently. CPU can be shared out again a moment later, so a container that wants too much is simply made to wait. Memory held by a process cannot be taken back without ending something, so a container that uses too much risks being killed.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 270" role="img" aria-label="Three outcomes for a container that wants more than it was given. If it wants more CPU than its CPU limit, the kernel throttles it: it runs slower but keeps running and nothing restarts. If it uses more memory than its memory limit while the node is under memory pressure, the kernel OOM-kills a process in it, the container exits with code 137 and the kubelet restarts it. If it uses more memory than its memory request and the whole node runs short of memory, the Pod may be evicted.">
    <defs><marker id="rl2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 135H238" />
    <path class="edge" d="M238 40V230" />
    <path class="edge" d="M238 40H270" marker-end="url(#rl2-head)" />
    <path class="edge" d="M238 135H270" marker-end="url(#rl2-head)" />
    <path class="edge" d="M238 230H270" marker-end="url(#rl2-head)" />
    <path class="edge" d="M500 40H540" marker-end="url(#rl2-head)" />
    <path class="edge" d="M500 135H540" marker-end="url(#rl2-head)" />
    <path class="edge" d="M500 230H540" marker-end="url(#rl2-head)" />
    <g class="node node--proc"><rect x="10" y="110" width="180" height="50" rx="8" /><text x="100" y="135">container</text></g>
    <g class="node node--call"><rect x="272" y="15" width="228" height="50" rx="8" /><text x="386" y="33">wants more CPU</text><text x="386" y="51">than its limit</text></g>
    <g class="node node--call"><rect x="272" y="110" width="228" height="50" rx="8" /><text x="386" y="128">uses more memory</text><text x="386" y="146">than its limit</text></g>
    <g class="node node--call"><rect x="272" y="205" width="228" height="50" rx="8" /><text x="386" y="223">over its memory</text><text x="386" y="241">request, node short</text></g>
    <g class="node node--ok"><rect x="542" y="15" width="208" height="50" rx="8" /><text x="646" y="33">throttled: slower,</text><text x="646" y="51">still running</text></g>
    <g class="node node--muted"><rect x="542" y="110" width="208" height="50" rx="8" /><text x="646" y="128">OOM kill, exit 137,</text><text x="646" y="146">kubelet restarts it</text></g>
    <g class="node node--muted"><rect x="542" y="205" width="208" height="50" rx="8" /><text x="646" y="223">Pod likely evicted</text><text x="646" y="241">to save the node</text></g>
  </svg>
  <figcaption>CPU over the limit costs speed, memory over the limit costs the process, and memory over the request only matters when the node runs short</figcaption>
</figure>

## CPU: throttled, never killed

The CPU limit is a hard ceiling. The kernel counts the CPU time a container uses in each short time slice, and once the budget of that slice is spent it pauses the container until the next slice. The container is not stopped for good and nothing restarts; it just runs slower and its latency goes up. Runtimes never kill a Pod for using too much CPU.

Two things follow from this.

- The limit bites **even when the node is idle**. A container with `cpu: 500m` limit stays at half a core while seven other cores sit unused. That is why many teams set a CPU request only and leave the limit out for latency-sensitive services.
- The request is a weight, not a cap. When cores are contended, a container with a larger request gets proportionally more time, and when they are idle it may use them all.

A service that is slow but not failing, with CPU pinned at its limit, is a throttling suspect. The [Container limits]({{ site.baseurl }}{% link _perf/11-05-container-limits.md %}) module of the Systems Performance course shows how to read the throttling counters.

## Memory: reactive, then a kill

The kernel enforces a memory limit with the **out-of-memory (OOM) killer**. The check is reactive. A container that goes over its limit is not necessarily killed in the same instant: the kernel acts when it sees memory pressure and cannot reclaim enough. When it does, it ends a process in that container. If that process is the container's main one (PID 1) and the Pod's restart policy allows it, Kubernetes restarts the container.

The memory **request** has a quieter job. It is used for scheduling, and on a node with cgroup v2 the runtime may also use it as a hint to protect that much memory from reclaim. The real consequence shows up on a busy node: a container that holds more than its request is the first to lose when the node runs short of memory overall, and its Pod is likely to be **evicted**. The Priority & eviction section covers eviction in detail, and the Pod lifecycle section has the QoS classes that order it.

A beta feature, `MemoryQoS` (beta since v1.37), adds memory throttling and optional reservation on cgroup v2 nodes. It is not needed to follow this section.

| | CPU | Memory |
|---|---|---|
| Limit hit | throttled | OOM kill (when the kernel is short of memory) |
| Container survives | yes | no, restarted if the Pod's restart policy allows |
| Compressible | yes | no |
| Request used for | placement and CPU weight | placement, and eviction order under pressure |

## Reading an OOM kill

When a container disappears and comes back, ask the Pod why. `kubectl describe pod` shows the last state of each container:

```
$ kubectl describe pod shop-api-7d9f6b5c8-x2k4p
Containers:
  api:
    Limits:
      cpu:          100m
      memory:       50Mi
    State:          Running
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137
    Ready:          False
    Restart Count:  5
```

`OOMKilled` with exit code 137 means the kernel ended the container for going over its memory limit. The restart count shows how often it already happened. There are two honest fixes: find and fix the memory leak, or, if the application behaves as designed, raise the memory limit (and usually the request with it).

Exit code 137 is 128 plus signal 9, so you may also see it for other kills. The reason `OOMKilled` is what ties it to memory.

## Memory counts more than the heap

Some memory is easy to forget.

**Memory-backed volumes.** An `emptyDir` with `medium: Memory` is a `tmpfs`, and the files you write there count as memory of the container, not as disk. Without a `sizeLimit` it can grow up to the Pod's memory limit. If the Pod has no memory limit either, the volume can grow until it has used the whole node. Files in a memory volume are never reclaimed under pressure, because only your application knows when it is done with them.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-cache
spec:
  containers:
    - name: cache
      image: busybox:1.37
      command: ["sleep", "3600"]
      resources:
        requests:
          memory: 128Mi
        limits:
          memory: 256Mi
      volumeMounts:
        - name: scratch
          mountPath: /scratch
  volumes:
    - name: scratch
      emptyDir:
        medium: Memory
        sizeLimit: 64Mi
```

**Everything in the container.** All of its memory counts toward the limit, including the page cache that belongs to its files. Leave headroom above the measured peak.

> **Note:** `0` means "no limit" for CPU and memory, the same as leaving the field out. For huge pages the rule is reversed: no limit means `0`, so the container cannot allocate huge pages at all, unless the Pod has a Pod-level huge page limit that the container inherits.

## Limits per container, cgroup per Pod

The kubelet also creates a cgroup for the whole Pod. With no Pod-level limits it adds up the container limits to size it, but only when **every** container (init containers included) has a limit for that resource. If even one container has none, that container is free to take whatever the node can give, and so the Pod as a whole has no cap for that resource. One unlimited container in a Pod opens the whole Pod.

> **Key idea:** a container over its CPU limit is throttled and keeps running, a container over its memory limit is OOM-killed (`OOMKilled`, exit 137) and restarted, and a container over its memory request is the first in line for eviction when the node runs out of memory.
