---
title: "MicroVMs"
order: 7
level: cloud
summary: "Lightweight VMs such as Firecracker and Kata Containers: a kernel per tenant with container-like start times, and what that means for overhead, limits and observability."
topics: ["Firecracker", "Kata Containers", "gVisor", "RuntimeClass"]
takeaways:
  - "A microVM is a KVM guest with a tiny VMM and minimal guest kernel: its own kernel, boot in about 125 ms, a few MiB of overhead."
  - "Firecracker powers AWS Lambda and Fargate; Kata runs each Pod in a lightweight VM, chosen per Pod with `runtimeClassName`."
  - "gVisor is not a VM but a user-space kernel, so syscall-heavy and I/O-heavy workloads pay the most."
  - "Firecracker has no device passthrough, so all I/O goes through virtio emulation, but it has built-in token-bucket rate limiters."
  - "Observability matches a VM: the host sees one process per microVM, while the guest sees its own kernel in full."
---

## The best of both

Containers start fast and pack densely, but share a kernel. VMs isolate well, but a full VM monitor such as QEMU emulates a whole PC: BIOS, PCI bus, video, sound, dozens of devices, and well over a million lines of code. A **lightweight VM** (microVM) keeps the VM's isolation and drops everything a server doesn't need:

- KVM for the CPU and memory, as in a normal VM;
- a tiny VMM with a handful of devices: virtio network and block, a vsock, a serial console;
- a minimal guest kernel that boots straight into the workload.

| | Full VM (KVM + QEMU) | MicroVM (Firecracker) | Container |
|---|---|---|---|
| boot | seconds | about 125 ms to the guest's init | milliseconds |
| memory overhead | tens to hundreds of MB | under 5 MiB per VM, plus the guest kernel | almost none |
| VMM code | well over a million lines (C) | tens of thousands of lines (Rust) | none |
| kernel per tenant | yes | yes | no |

<figure class="flow flow--layers">
  <svg viewBox="0 0 760 280" role="img" aria-label="Three stacks. Container: the app runs directly on the host kernel with namespaces and cgroups, on hardware. MicroVM: the app runs on its own guest kernel, inside a Firecracker process that the jailer wraps in namespaces, a cgroup and seccomp, on the host kernel with KVM, on hardware. gVisor: the app runs on Sentry, a user-space kernel written in Go, which makes a limited set of system calls to the host kernel.">
    <text class="edge-label" x="130" y="14">container</text>
    <text class="edge-label" x="380" y="14">microVM</text>
    <text class="edge-label" x="630" y="14">gVisor</text>
    <g class="node node--proc"><rect x="10" y="130" width="240" height="40" rx="8" /><text x="130" y="150">app</text></g>
    <g class="node node--call"><rect x="10" y="180" width="240" height="40" rx="8" /><text x="130" y="200">host kernel: ns + cgroups</text></g>
    <g class="node node--muted"><rect x="10" y="230" width="240" height="40" rx="8" /><text x="130" y="250">hardware</text></g>
    <g class="node node--proc"><rect x="260" y="30" width="240" height="40" rx="8" /><text x="380" y="50">app</text></g>
    <g class="node node--call"><rect x="260" y="80" width="240" height="40" rx="8" /><text x="380" y="100">guest kernel</text></g>
    <g class="node node--ok"><rect x="260" y="130" width="240" height="40" rx="8" /><text x="380" y="150">firecracker in jailer</text></g>
    <g class="node node--call"><rect x="260" y="180" width="240" height="40" rx="8" /><text x="380" y="200">host kernel + KVM</text></g>
    <g class="node node--muted"><rect x="260" y="230" width="240" height="40" rx="8" /><text x="380" y="250">hardware</text></g>
    <g class="node node--proc"><rect x="510" y="80" width="240" height="40" rx="8" /><text x="630" y="100">app</text></g>
    <g class="node node--ok"><rect x="510" y="130" width="240" height="40" rx="8" /><text x="630" y="150">Sentry: kernel in Go</text></g>
    <g class="node node--call"><rect x="510" y="180" width="240" height="40" rx="8" /><text x="630" y="200">host kernel</text></g>
    <g class="node node--muted"><rect x="510" y="230" width="240" height="40" rx="8" /><text x="630" y="250">hardware</text></g>
  </svg>
  <figcaption>A microVM adds a guest kernel; gVisor adds a kernel in user space instead</figcaption>
</figure>

The Firecracker **jailer** puts each VMM process in its own namespaces, cgroup and seccomp filter, so an escape from the guest still lands in a container-like sandbox. The word "container" is used loosely here: Kata calls its microVMs containers. "MicroVM" is clearer.

## Implementations

| Project | What it is | Where you meet it |
|---|---|---|
| **Firecracker** | a minimal VMM on KVM, written in Rust | AWS Lambda and Fargate; your own hosts |
| **Kata Containers** | an OCI runtime that runs each Pod or container inside a lightweight VM; the VMM can be QEMU, Cloud Hypervisor, Firecracker or Dragonball | Kubernetes nodes that need strong isolation |
| **Cloud Hypervisor** | another small Rust VMM for cloud workloads | under Kata, or on its own |
| **gVisor** | not a VM: a user-space kernel (Sentry) that implements Linux system calls itself and makes only a small set of real calls to the host | GKE Sandbox; your own hosts via `runsc` |

Kata grew out of Intel Clear Containers, which first showed VMs booting in tens of milliseconds. In Kubernetes you choose these per Pod with a **RuntimeClass**:

```
apiVersion: v1
kind: Pod
metadata:
  name: untrusted-job
spec:
  runtimeClassName: kata     # or gvisor, mapped to runsc on the node
  containers:
  - name: job
    image: registry.example.com/job:1.4
```

gVisor behaves more like a container than a VM for performance: no guest kernel to boot, but every system call goes through the Sentry, so syscall-heavy and I/O-heavy workloads pay the most.

## Overhead

The CPU and memory costs are those of any KVM guest (see [VM overhead]({{ site.baseurl }}{% link _perf/11-02-vm-overhead.md %})): VM exits, two-step address translation, a guest kernel's worth of memory. The VMM itself is small, so the per-VM memory cost drops from tens of megabytes to a few.

I/O is the main difference. Firecracker deliberately supports no device passthrough or SR-IOV: every packet and block request goes through its virtio emulation, in the VMM process on the host. That is safe and fast enough for most functions and services, but a disk- or network-heavy workload will see more CPU per I/O than on a VM with direct hardware access.

## Resource controls

| Layer | Controls |
|---|---|
| VM configuration | vCPU count and memory size, fixed at boot; a balloon device can take memory back |
| VMM | Firecracker has built-in token-bucket **rate limiters** per network and block device, for bandwidth and operations per second |
| host | the VMM is a normal host process, so cgroups (`cpu.max`, `memory.max`), cpusets and `tc` qdiscs apply as for any process (see [Container limits]({{ site.baseurl }}{% link _perf/11-05-container-limits.md %})) |

## Observability

The same as KVM, and the opposite of containers:

| From | Sees |
|---|---|
| **host** | all physical resources; each microVM as **one process** (`firecracker`, or `qemu-system-*` / `cloud-hypervisor` under Kata), with a thread per vCPU. Not the guest's processes or files |
| **guest** | its own kernel and processes in full; perf, Ftrace and BPF all work. Its CPUs are its vCPUs, and `top` shows its own load average |

From the host, each whole VM is one line (the jailer has already turned itself into the `firecracker` process):

```
host# top -b -n 1 | head -9 | tail -3
    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND
  51842 root      20   0 1073.4m 262.1m 260.8m S 198.7   0.8   1:42.17 firecracker
  51655 root      20   0 1073.4m 131.7m 130.9m S   1.3   0.4   0:03.88 firecracker
```

Inside it, you see who is using those two CPUs:

```
guest# top -b -n 1 | head -10
top - 09:41:22 up 7 min,  0 users,  load average: 1.94, 1.12, 0.48
Tasks:  58 total,   3 running,  55 sleeping,   0 stopped,   0 zombie
%Cpu(s): 88.2 us, 11.8 sy,  0.0 ni,  0.0 id,  0.0 wa,  0.0 hi,  0.0 si,  0.0 st
MiB Mem :    985.6 total,    701.3 free,     98.4 used,    185.9 buff/cache

    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND
    412 app       20   0  843.2m 120.6m  18.3m R 100.0  12.2   3:01.55 node
    418 app       20   0  843.2m 118.9m  18.1m R  94.1  12.1   2:58.02 node
      1 root      20   0   18.4m  10.2m   8.0m S   0.0   1.0   0:00.62 init
```

The guest's numbers are its own: 2 CPUs, about 1 GiB, a load average that has nothing to do with the host's. Inside a container, the same commands would have shown the host.

> **Key idea:** a microVM is a KVM guest with a tiny VMM: a kernel per tenant, VM-grade isolation, boot in about a hundred milliseconds and a few MiB of overhead. It performs and is observed like a VM: the host sees one process per tenant, the guest sees its own kernel in full, and I/O goes through the VMM rather than straight to hardware.
