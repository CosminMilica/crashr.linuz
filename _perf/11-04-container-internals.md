---
title: "Container internals"
order: 4
level: cloud
summary: "Containers as namespaces plus cgroups on one shared kernel, what that wins and loses against VMs, and where the overhead really is."
topics: ["namespaces", "cgroup v2", "overlayfs", "lsns"]
takeaways:
  - "All containers share the host kernel: faster start and no guest kernel, but more contention and a weaker security boundary."
  - "A container is ordinary processes plus namespaces (what they see) and cgroups (what they use); the kernel has no container object."
  - "CPU and memory access have no overhead, because every Linux process already lives in namespaces and a cgroup."
  - "The extra I/O layers are overlayfs for files and veth, bridge and NAT for network; `--network host` skips the network hops."
  - "The real cost is sharing: caches, interrupts and kernel locks, and perf or BPF usually do not work inside a container."
---

## One kernel, many tenants

**OS virtualization** splits one kernel into isolated instances: containers. How to build and run them is in [Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}). For performance, the one fact that matters is that **all containers share the host's kernel**.

| Win over VMs | Why |
|---|---|
| start in milliseconds | no kernel to boot |
| all memory goes to the app | no guest kernel, no QEMU |
| one page cache | no double caching; containers using the same image files share cached pages |
| flexible CPU and memory sharing | cgroups can let a container use idle capacity (**bursting**) |
| host sees everything | every container process is a normal host process |
| real CPUs | spin-then-block locks behave as designed; there are no vCPUs that might be descheduled |

| Loss | Why |
|---|---|
| more contention in the kernel | locks, caches, buffers and queues are shared by all tenants |
| the guest can't analyze the kernel | perf, Ftrace and BPF usually don't work inside a container |
| no custom kernel | no other kernel version, no modules, no special builds |
| one kernel panic stops everyone | |
| weaker security boundary | one kernel bug can expose every tenant |

The first two together are the trap: moving an app from a VM to a container makes kernel contention **more** likely and makes it **harder** for you to see. Lightweight VMs (see [MicroVMs]({{ site.baseurl }}{% link _perf/11-07-microvms.md %})) remove most of these losses, at the cost of some of the wins.

## Namespaces and cgroups

The kernel has no "container" object. Runtimes such as `containerd` and `runc` build one from parts:

| Part | Decides | Covered in |
|---|---|---|
| **namespaces** | what the processes can **see**: PIDs, mounts, network, hostname, users, IPC, cgroup tree, clocks (`time`, since 5.6) | [Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}) |
| **cgroups** | how much they can **use**: CPU, memory, I/O, PIDs | [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) and [Container limits]({{ site.baseurl }}{% link _perf/11-05-container-limits.md %}) |
| **seccomp**, capabilities, LSMs | which system calls and privileges they get | |

`lsns` lists the namespaces on a host; each container shows up as a set of new ones:

```
# lsns -t pid -t net
        NS TYPE NPROCS     PID USER  COMMAND
4026531836 pid     214       1 root  /sbin/init
4026531840 net     211       1 root  /sbin/init
4026532311 pid       9    5120 root  nginx: master process nginx -g daemon off;
4026532314 net       9    5120 root  nginx: master process nginx -g daemon off;
4026532402 pid      23    7731 70    postgres
4026532405 net      23    7731 70    postgres
```

In Kubernetes, the containers of a **Pod** share a network namespace (one IP, talk over `localhost`) and sit under one Pod cgroup. With the systemd cgroup driver the tree looks like this:

```
/sys/fs/cgroup/
├── system.slice/
│   ├── containerd.service
│   └── kubelet.service
└── kubepods.slice/
    ├── kubepods-pod<uid>.slice/                 a Guaranteed Pod
    ├── kubepods-burstable.slice/
    │   └── kubepods-burstable-pod<uid>.slice/   a Burstable Pod
    │       ├── cri-containerd-<id>.scope        one container
    │       └── cri-containerd-<id>.scope
    └── kubepods-besteffort.slice/
```

A Docker container on a systemd host is simply `system.slice/docker-<id>.scope`.

> **Note:** the book (2020) describes cgroup v1, with v2 "coming". Today v2 is the default on every major distribution, Docker and Kubernetes (v2 support GA since 1.25; v1 in maintenance mode since 1.31) use it, and recent systemd releases have dropped v1. This section uses v2 names; the v1 names you'll still see in older docs are mapped in [Container limits]({{ site.baseurl }}{% link _perf/11-05-container-limits.md %}).

## Where the overhead is

| Resource | Overhead |
|---|---|
| **CPU** | none: user code runs directly, and every Linux process already lives in namespaces and a cgroup, container or not |
| **memory access** | none: no second address translation |
| **memory size** | none extra; shared image files share page cache |
| **file I/O** | an extra layer if the path goes through overlayfs |
| **network I/O** | extra hops: veth pair, bridge, NAT or packet-filter rules |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="File I/O from a container goes from the app through overlayfs to the host filesystem, such as ext4 or XFS, and then the disk. Network I/O goes from the app through a veth pair, then a bridge with NAT or packet-filter rules, then the network card. Overlayfs, veth and the bridge are the extra container layers.">
    <defs><marker id="containers-io-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="80" width="760" height="62" rx="10" />
    <text class="band-label" x="14" y="37">file I/O</text>
    <text class="band-label" x="14" y="111">network</text>
    <path class="edge" d="M210 37H238" marker-end="url(#containers-io-head)" />
    <path class="edge" d="M400 37H428" marker-end="url(#containers-io-head)" />
    <path class="edge" d="M590 37H628" marker-end="url(#containers-io-head)" />
    <path class="edge" d="M210 111H238" marker-end="url(#containers-io-head)" />
    <path class="edge" d="M400 111H428" marker-end="url(#containers-io-head)" />
    <path class="edge" d="M590 111H628" marker-end="url(#containers-io-head)" />
    <g class="node node--proc"><rect x="110" y="19" width="100" height="36" rx="8" /><text x="160" y="37">app</text></g>
    <g class="node node--call"><rect x="240" y="19" width="160" height="36" rx="8" /><text x="320" y="37">overlayfs</text></g>
    <g class="node node--muted"><rect x="430" y="19" width="160" height="36" rx="8" /><text x="510" y="37">ext4 / XFS</text></g>
    <g class="node node--muted"><rect x="630" y="19" width="120" height="36" rx="8" /><text x="690" y="37">disk</text></g>
    <g class="node node--proc"><rect x="110" y="93" width="100" height="36" rx="8" /><text x="160" y="111">app</text></g>
    <g class="node node--call"><rect x="240" y="93" width="160" height="36" rx="8" /><text x="320" y="111">veth pair</text></g>
    <g class="node node--call"><rect x="430" y="93" width="160" height="36" rx="8" /><text x="510" y="111">bridge, NAT</text></g>
    <g class="node node--muted"><rect x="630" y="93" width="120" height="36" rx="8" /><text x="690" y="111">NIC</text></g>
  </svg>
  <figcaption>Amber boxes are the container's extra layers; the rest is the same as on bare metal</figcaption>
</figure>

- **overlayfs** shows up in kernel stacks as `ovl_*` functions (`ovl_write_iter`, `ovl_open`). For a few thousand IOPS it costs next to nothing. The first write to a file from the image copies the whole file up to the writable layer, which can be slow for big files. Put write-heavy data on a **volume** (a bind mount), which skips overlayfs.
- **network**: host networking (`--network host`) removes the veth and bridge hops. In Kubernetes, `kube-proxy` in iptables mode walks long rule lists when there are thousands of Services, which adds CPU per new connection; nftables mode or an eBPF data plane (Cilium) avoids that.

## Contention from neighbors

The biggest cost of containers is not overhead but **sharing**, more of it than between VMs:

| Shared thing | Effect |
|---|---|
| CPU caches and TLB | other tenants evict your entries; context switches between tenants can flush the TLB (PCID makes this cheaper) |
| interrupts | other tenants' network and disk interrupts briefly run on your CPUs |
| kernel structures | locks, the dentry and inode caches, buffers and queues are global. A neighbor that floods the dentry cache can make your `stat()` calls slower |
| packet filtering | container networking rules cost CPU for everyone's packets |
| physical devices | CPUs, disks and NICs, unless resource controls divide them |

Only the last row is directly managed by resource controls, the subject of the next module.

> **Key idea:** a container is ordinary processes plus namespaces (what they see) and a cgroup (what they use) on the host's one kernel. CPU and memory run at native speed and the extra I/O layers are cheap; the real risk is contention on shared caches and kernel structures, which the container itself usually can't observe.
