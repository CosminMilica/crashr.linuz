---
title: "Pinned CPUs"
order: 2
level: node-resources
summary: "The CPU Manager's none and static policies: the shared pool, exclusive CPUs for Guaranteed containers with whole-number requests, the reserved CPUs and the policy options."
topics: ["CPU Manager", "static policy", "cpuset", "full-pcpus-only"]
takeaways:
  - "`cpuManagerPolicy: static` gives a container its own CPUs and takes them from the shared pool, so it is never throttled or moved."
  - "Only `Guaranteed` Pods with a whole-number CPU request qualify: `2` is pinned, `1500m` or request `1` with limit `2` is not."
  - "The kubelet needs a CPU reservation above zero, set with `reservedSystemCPUs` or `kubeReserved` and `systemReserved`."
  - "`full-pcpus-only` refuses a Pod that cannot get whole physical cores (`SMTAlignmentError`)."
  - "Without `strict-cpu-reservation`, Burstable and BestEffort Pods can use the reserved CPUs."
---

## Two policies

The CPU Manager runs on every node, but its default policy does nothing special.

| Policy | What the kubelet does | CPU limits are enforced by |
|---|---|---|
| `none` (default) | nothing beyond the normal OS scheduler: containers float over all CPUs | CFS quota |
| `static` | gives some containers CPUs of their own | cpuset for pinned containers, CFS quota for the rest |

With CFS quota a container that hits its limit is **throttled** (paused until the next period), and between periods the kernel may move it to another core and its warm CPU caches are lost. A latency-sensitive program feels both. The `static` policy removes the cause: the container gets whole CPUs for itself and nothing else runs there.

## The shared pool and the exclusive CPUs

Under `static`, the node's CPUs are split in two kinds.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="A node with eight CPUs under the static CPU Manager policy. CPUs 0 and 1 are reserved for the system. CPUs 2 and 3 are exclusive to the container shop-engine. CPUs 4 and 5 are exclusive to the container shop-search. CPUs 6 and 7 form the shared pool used by all other containers.">
    <g class="node node--call"><rect x="10" y="15" width="75" height="40" rx="6"/><text x="47" y="35">cpu0</text></g>
    <g class="node node--call"><rect x="95" y="15" width="75" height="40" rx="6"/><text x="132" y="35">cpu1</text></g>
    <g class="node node--ok"><rect x="180" y="15" width="75" height="40" rx="6"/><text x="217" y="35">cpu2</text></g>
    <g class="node node--ok"><rect x="265" y="15" width="75" height="40" rx="6"/><text x="302" y="35">cpu3</text></g>
    <g class="node node--ok"><rect x="350" y="15" width="75" height="40" rx="6"/><text x="387" y="35">cpu4</text></g>
    <g class="node node--ok"><rect x="435" y="15" width="75" height="40" rx="6"/><text x="472" y="35">cpu5</text></g>
    <g class="node node--proc"><rect x="520" y="15" width="75" height="40" rx="6"/><text x="557" y="35">cpu6</text></g>
    <g class="node node--proc"><rect x="605" y="15" width="75" height="40" rx="6"/><text x="642" y="35">cpu7</text></g>
    <g class="node node--call"><rect x="10" y="75" width="160" height="40" rx="6"/><text x="90" y="95">reserved</text></g>
    <g class="node node--ok"><rect x="180" y="75" width="160" height="40" rx="6"/><text x="260" y="95">shop-engine</text></g>
    <g class="node node--ok"><rect x="350" y="75" width="160" height="40" rx="6"/><text x="430" y="95">shop-search</text></g>
    <g class="node node--proc"><rect x="520" y="75" width="160" height="40" rx="6"/><text x="600" y="95">shared pool</text></g>
  </svg>
  <figcaption>Pinned containers leave the shared pool; everything else shares what remains</figcaption>
</figure>

| Kind | Who uses it |
|---|---|
| **Exclusive CPUs** | one container: it is the only one allowed on them, through a cpuset |
| **Shared pool** | every other container: `BestEffort`, `Burstable`, and `Guaranteed` ones with a fractional CPU count |
| **Reserved CPUs** | the kubelet, the container runtime and system daemons |

The kubelet needs a CPU reservation above zero when `static` is on. A zero reservation could let the shared pool become empty. You set it with `reservedSystemCPUs` (an explicit list) or with `kubeReserved` and `systemReserved`.

## Who gets exclusive CPUs

A container is pinned only if both rules hold:

1. its Pod is in the `Guaranteed` QoS class, and
2. its CPU request is a **whole number** of CPUs (`1`, `2`, `4`, never `1500m`).

When you write only a limit, the request defaults to it, so a container with `limits: {cpu: "2"}` alone counts too. The container gets exactly as many pinned CPUs as it asks for, and CFS quota is not used for it any more: it cannot be throttled, because the CPUs are its own.

| Container resources | QoS class | CPU placement |
|---|---|---|
| nothing set | `BestEffort` | shared pool |
| request `1`, limit `2` | `Burstable` | shared pool |
| request and limit `1500m` | `Guaranteed` | shared pool (fractional) |
| request and limit `2` | `Guaranteed` | **2 exclusive CPUs** |

A Pod for the diagram above could look like this:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-engine
spec:
  containers:
    - name: engine
      image: nginx:1.29
      resources:
        requests:
          cpu: "2"
          memory: 2Gi
        limits:
          cpu: "2"
          memory: 2Gi
```

> **Note:** Exclusive only means exclusive from other Pods. The container runtime and the kubelet themselves may still run on those CPUs. Also, the CPU Manager cannot handle CPUs being taken offline or brought online while the node runs.

## Policy options

The static policy can be tuned with `cpuManagerPolicyOptions` in the kubelet configuration. Each option is a key with a string value.

| Option | Effect | Stage in v1.38 |
|---|---|---|
| `full-pcpus-only` | allocate whole physical cores only, so two Pods never share the hyper-threads of one core | stable since v1.33 |
| `strict-cpu-reservation` | no Pod of any class may run on the reserved CPUs | stable since v1.35 |
| `prefer-align-cpus-by-uncorecache` | best effort: give one container CPUs that share a last-level cache | stable |
| `distribute-cpus-across-numa` | when a container needs several NUMA nodes, split its CPUs evenly between them | beta, on by default |
| `distribute-cpus-across-cores` | spread the hardware threads over as many physical cores as possible | alpha, hidden by default |
| `align-by-socket` | align at the socket boundary instead of the NUMA boundary | alpha, hidden by default |

Beta options are visible unless you switch off the `CPUManagerPolicyBetaOptions` gate; alpha options appear only with `CPUManagerPolicyAlphaOptions` set to true. You still have to name each option you want in the file.

Two of them matter most:

- With `full-pcpus-only`, a Pod whose CPU request cannot be filled with complete physical cores is refused by the kubelet. It ends in the `Failed` phase with the message `SMTAlignmentError`.
- Without `strict-cpu-reservation`, a `Burstable` or `BestEffort` Pod can use the reserved CPUs, because admission compares only requests with the allocatable CPUs. A noisy Pod can then starve the host's own services.

The node configuration that goes with the picture:

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
cpuManagerPolicy: static
reservedSystemCPUs: "0-1"
cpuManagerPolicyOptions:
  full-pcpus-only: "true"
  strict-cpu-reservation: "true"
```

> **Key idea:** The `static` CPU Manager policy gives containers of `Guaranteed` Pods with whole-number CPU requests their own CPUs and takes them out of the shared pool, so they are never throttled or moved; every other container shares the remaining CPUs.
