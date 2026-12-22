---
title: "CRI & cgroups"
order: 7
level: containers
summary: "How the kubelet talks to the container runtime through the CRI, what an incompatible runtime does to a node, and cgroup v2 as the way limits are enforced on every node."
topics: ["CRI", "containerd", "cgroup v2", "failCgroupV1"]
takeaways:
  - "The kubelet is a gRPC client of the container runtime through the CRI; dockershim is gone."
  - "Since v1.26 the runtime must speak CRI `v1` or the node does not register, so upgrade the runtime before the kubelet."
  - "Requests and limits become cgroup settings written by the kubelet and the runtime."
  - "cgroup v2 is the supported mode; `stat -fc %T /sys/fs/cgroup/` prints `cgroup2fs` for v2 and `tmpfs` for v1."
  - "cgroup v1 is deprecated and the kubelet refuses to start on it unless `failCgroupV1: false` is set."
---

## The kubelet needs a runtime

Kubernetes does not start containers itself. Each node runs a **container runtime** such as containerd or CRI-O, and the kubelet asks it to create Pods and containers. The contract between them is the **Container Runtime Interface (CRI)**: a plugin interface, so the kubelet works with many runtimes without being rebuilt for each. (Older clusters also had a built-in Docker layer called dockershim. It is gone; you now install a CRI runtime directly.) What each runtime does below the CRI is covered in [Runtime stack]({{ site.baseurl }}{% link _ctr/05-01-runtime-stack.md %}).

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 152" role="img" aria-label="The path from the kubelet to a running container. The kubelet talks CRI over gRPC to a container runtime such as containerd or CRI-O. The runtime starts the container with an OCI runtime such as runc. The container's resources are limited by cgroup v2 in the Linux kernel.">
    <defs><marker id="cri-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="10" width="110" height="44" rx="8" /><text x="56" y="32">kubelet</text></g>
    <g class="node node--proc"><rect x="211" y="10" width="200" height="44" rx="8" /><text x="311" y="32">containerd or CRI-O</text></g>
    <g class="node node--proc"><rect x="481" y="10" width="90" height="44" rx="8" /><text x="526" y="32">runc</text></g>
    <g class="node node--ok"><rect x="631" y="10" width="108" height="44" rx="8" /><text x="685" y="32">container</text></g>
    <g class="node node--muted"><rect x="499" y="94" width="240" height="44" rx="8" /><text x="619" y="116">kernel: cgroup v2</text></g>
    <path class="edge" d="M111 32H211" marker-end="url(#cri-head)" />
    <path class="edge" d="M411 32H481" marker-end="url(#cri-head)" />
    <path class="edge" d="M571 32H631" marker-end="url(#cri-head)" />
    <path class="edge" d="M685 54V94" marker-end="url(#cri-head)" />
    <text class="edge-label" x="161" y="24">CRI gRPC</text>
    <text class="edge-label" x="446" y="24">starts</text>
    <text class="edge-label" x="665" y="80" text-anchor="end">limits</text>
  </svg>
  <figcaption>The kubelet speaks the CRI to the runtime, the runtime starts the container, and the kernel enforces its limits with cgroups</figcaption>
</figure>

## How the kubelet connects

The kubelet is a gRPC **client**. The runtime offers two services on a socket: one for running Pods and containers, one for images. The kubelet is told where the runtime listens with its `--container-runtime-endpoint` flag (the two services can be configured separately).

The CRI itself has versions. Since Kubernetes v1.26 the kubelet requires a runtime that supports the `v1` API. If the runtime does not, **the node does not register** with the cluster. This matters in two cases:

- **Upgrades.** The kubelet restarts when you upgrade a node. A runtime too old for `v1` leaves the node unregistered and logs an error.
- **Runtime upgrades.** After a runtime upgrade the kubelet has to reconnect. That works only if the new runtime speaks `v1`, and sometimes it needs a kubelet restart once the runtime is configured properly.

Upgrade the runtime to a version that supports the `v1` CRI **before** you upgrade the kubelet.

### Large nodes: list streaming

The CRI list calls (`ListContainers`, `ListPodSandbox`, `ListImages`) return everything in one message. On a node with a huge number of containers, running and stopped, roughly more than 10,000, that message can pass the 16 MiB limit of the client library, and the kubelet then fails when it reconciles with the runtime. This happens on nodes with heavy churn, such as CI or batch systems.

The feature gate `CRIListStreaming` (beta since v1.38, on by default) switches the kubelet to streaming calls (`StreamContainers`, `StreamPodSandboxes`, `StreamImages`) that split the answer over several messages. If the runtime lacks them, the kubelet falls back to the single-message calls, and remembers that until it restarts. To turn it off, set `CRIListStreaming=false` in the kubelet's feature gates and restart it.

## cgroups: where limits are enforced

Requests and limits in a Pod spec become **cgroup** settings: the kubelet and the runtime write them for each container and each Pod. How cgroups work is explained in the Linux course ([cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})) and their use as a defence in [Resource limits]({{ site.baseurl }}{% link _ctr/02-02-resource-limits.md %}).

Linux has two versions. **cgroup v2** is stable in Kubernetes. Its advantages over v1:

| v2 feature | Why it helps |
|---|---|
| one unified hierarchy | simpler API, one tree instead of a tree per resource |
| safer delegation of a subtree to a container | the container can manage its own part without breaking out |
| pressure stall information (PSI) | a direct measure of how much a group is waiting for CPU, memory or I/O |
| better accounting | memory counts network and kernel memory and write-back of the page cache |

Some features need v2 and nothing else. The Memory QoS feature (see the Requests, limits & quotas section) is one.

### Requirements for v2

- a distribution that turns cgroup v2 on by default (for example Ubuntu 22.04 and later, Debian 11 and later, Fedora, RHEL 9 and later, Container-Optimized OS);
- Linux kernel 5.8 or later;
- a runtime that supports v2: containerd 1.4 or later, CRI-O 1.20 or later;
- the kubelet and the runtime both use the **systemd cgroup driver**.

On a node, `stat -fc %T /sys/fs/cgroup/` prints `cgroup2fs` for v2 and `tmpfs` for v1.

### cgroup v1 is deprecated

cgroup v1 has been deprecated since v1.35. A kubelet **refuses to start** on a v1 node by default. An administrator can set `failCgroupV1: false` in the kubelet configuration file to allow it, but plan to move to v2. When you do, the kubelet detects the version itself and needs no extra setting, and users notice nothing unless something reads the cgroup filesystem directly.

> **Note:** A program that reads `/sys/fs/cgroup` itself, or sizes itself from the limits, needs to understand v2. Typical cases: monitoring and security agents (update them), cAdvisor run as its own DaemonSet (v0.43.0 or later), Java (JDK 8u372, 11.0.16, 15 or later), `automaxprocs` (v1.5.1 or later) and Node.js (v20.3.0 or later; older versions can read the host's memory instead of the limit and size the heap too large, ending in out-of-memory kills, so set `--max-old-space-size` there).

> **Key idea:** The kubelet drives the container runtime through the CRI, and the runtime needs the `v1` API or the node does not register. Limits are enforced with cgroups, and v2 is the supported mode: v1 is deprecated and the kubelet refuses to run on it unless told otherwise.
