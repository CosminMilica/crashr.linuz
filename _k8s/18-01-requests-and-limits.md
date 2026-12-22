---
title: "Requests & limits"
order: 1
level: resources
summary: "The two numbers every container should carry: a request the scheduler plans with and a limit the kernel enforces, plus the CPU and memory units."
topics: ["requests", "limits", "resources", "cpu and memory units"]
takeaways:
  - "A request is what the scheduler reserves for the Pod; a limit is a ceiling the kernel enforces through the container cgroup."
  - "A request larger than its limit is rejected; a limit with no request is copied into the request; no limit means unlimited."
  - "CPU is in cores or millicores (`250m` is a quarter core), memory in bytes with `Mi` or `Gi`."
  - "Case matters: memory `400m` is 0.4 bytes, so write `400Mi`."
  - "Set numbers from measured use (`kubectl top pod`), not from guesses."
---

## Two numbers, two jobs

A container with no resource settings is a guest with no booking. It can land on any node, even one that is already full, and it can use as much CPU and memory as the node has left. Kubernetes lets you describe what a container needs with two numbers per resource:

| Number | Field | Who uses it | What it means |
|---|---|---|---|
| **Request** | `resources.requests` | the scheduler first, then the kubelet | "I need at least this much." The Pod is only placed on a node that still has this amount free, and the node keeps it reserved for the Pod. |
| **Limit** | `resources.limits` | the kubelet and the container runtime, enforced by the kernel | "I must never use more than this." |

Both live in the `resources` block of each container. Here is a small web container:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-web
spec:
  containers:
    - name: web
      image: nginx:1.29
      ports:
        - containerPort: 80
      resources:
        requests:
          cpu: 250m
          memory: 128Mi
        limits:
          memory: 256Mi
```

This container asks for a quarter of a CPU core and 128 MiB, and it may never go above 256 MiB of memory. It has no CPU limit, which is a deliberate choice that the next module explains.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 230" role="img" aria-label="The resources block of a container is read by three parties. The kube-scheduler uses the requests to choose a node, and the Pod stays Pending if no node fits. The kubelet and container runtime write the requests and limits into cgroup settings. The Linux kernel enforces the limits by throttling CPU or killing a process that uses too much memory.">
    <defs><marker id="rl1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M180 115H220" />
    <path class="edge" d="M220 35V195" />
    <path class="edge" d="M220 35H260" marker-end="url(#rl1-head)" />
    <path class="edge" d="M220 115H260" marker-end="url(#rl1-head)" />
    <path class="edge" d="M220 195H260" marker-end="url(#rl1-head)" />
    <path class="edge" d="M490 35H540" marker-end="url(#rl1-head)" />
    <path class="edge" d="M490 115H540" marker-end="url(#rl1-head)" />
    <path class="edge" d="M490 195H540" marker-end="url(#rl1-head)" />
    <g class="node node--proc"><rect x="10" y="85" width="170" height="60" rx="8" /><text x="95" y="105">container</text><text x="95" y="125">resources block</text></g>
    <g class="node node--call"><rect x="262" y="10" width="228" height="50" rx="8" /><text x="376" y="28">kube-scheduler</text><text x="376" y="46">reads the requests</text></g>
    <g class="node node--call"><rect x="262" y="90" width="228" height="50" rx="8" /><text x="376" y="108">kubelet + runtime</text><text x="376" y="126">pass both on</text></g>
    <g class="node node--call"><rect x="262" y="170" width="228" height="50" rx="8" /><text x="376" y="188">Linux kernel</text><text x="376" y="206">enforces the limits</text></g>
    <g class="node node--ok"><rect x="542" y="10" width="208" height="50" rx="8" /><text x="646" y="28">node chosen</text><text x="646" y="46">or Pod stays Pending</text></g>
    <g class="node node--muted"><rect x="542" y="90" width="208" height="50" rx="8" /><text x="646" y="108">cgroup files</text><text x="646" y="126">written per container</text></g>
    <g class="node node--muted"><rect x="542" y="170" width="208" height="50" rx="8" /><text x="646" y="188">CPU throttled or</text><text x="646" y="206">process OOM-killed</text></g>
  </svg>
  <figcaption>Requests are for placing and reserving, limits are for enforcing: three different readers of one block</figcaption>
</figure>

## What a request really does

The scheduler adds up the requests of all Pods already on a node and only accepts a new Pod if the total stays within what the node can give. It compares **requests**, not live usage. A node whose CPU is 5 percent busy still refuses a Pod when the requests on it already add up to everything. That protects you from the daily peak: the capacity you reserved is still there when traffic comes.

A request is not a ceiling. If the node has spare room, a container may use more than it asked for. On a busy node the request also acts as a weight: when several containers fight for CPU, the one with the larger request gets the larger share. Memory is different, and the next module shows how.

## What a limit really does

The limit is passed by the kubelet to the container runtime, which turns it into settings of the Linux **cgroup** that holds the container (the [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) module explains the mechanism). The kernel does the enforcing. Whatever you put in `limits` is a rule the container cannot argue with.

Three rules about how the two numbers combine:

- Set a limit and no request, and Kubernetes copies the limit into the request, unless a namespace default has already filled the request in (the LimitRange module covers defaults).
- A request larger than its limit is invalid, and the API server rejects the Pod.
- Leave a limit out, or set it to `0`, and for `cpu` and `memory` the container has no limit at all.

A Pod's QoS class (Guaranteed, Burstable or BestEffort) comes straight from these numbers: the Pod lifecycle section has the rules.

## Units

CPU is counted in **cores**, always as an absolute amount: `500m` is the same slice of compute on a 2-core and a 48-core node.

| Value | Meaning |
|---|---|
| `1` | one core (a physical core, or a virtual CPU on a cloud VM) |
| `250m` | 250 millicores, a quarter of a core |
| `0.25` | the same quarter, written as a decimal |
| `0.5m` | invalid: nothing finer than `1m` exists |

Prefer the `m` form below one core: a typo such as `0.0005` is hard to see, while `0.5m` stands out.

Memory is counted in **bytes**, written with a suffix:

| Suffix | Meaning | Example |
|---|---|---|
| `Ki`, `Mi`, `Gi` | powers of two (1024) | `256Mi` is 268,435,456 bytes |
| `K`, `M`, `G` | powers of ten (1000) | `256M` is 256,000,000 bytes |
| plain number | bytes | `134217728` |

> **Note:** case matters. `400m` of memory is **0.4 bytes** (the lowercase `m` means thousandths), not 400 megabytes. If you meant 400 mebibytes, write `400Mi`. Use `Mi` and `Gi` by habit.

The built-in resource types are:

| Resource | Unit | Notes |
|---|---|---|
| `cpu` | cores | compressible: the kernel can slow a container down |
| `memory` | bytes | not compressible: memory can only be taken back by killing |
| `ephemeral-storage` | bytes | local scratch disk, covered in the Volumes section |
| `hugepages-<size>` | bytes | Linux only; cannot be overcommitted, so request and limit are equal |

Clusters can also add **extended resources** with their own names, such as GPUs; the next modules and the Dynamic resource allocation section deal with them.

## A first rule of thumb

| Resource | Request | Limit |
|---|---|---|
| memory | what the app needs in normal work, with headroom | a ceiling the app should never reach; many teams set it equal to the request |
| CPU | what the app needs in normal work | often none, so the container can use idle CPU; set one when you must cap a noisy or untrusted workload |

Measure before you decide: look at real usage over a busy week with your monitoring (the Logs, metrics & traces section) or `kubectl top pod`, and set the numbers from that. An invented number is a guess that either wastes the node or kills the app.

> **Key idea:** a request is what the scheduler reserves for you and a limit is what the kernel will not let you exceed; write CPU in cores or millicores (`250m`), memory in `Mi` or `Gi`, and base both on measured use.
