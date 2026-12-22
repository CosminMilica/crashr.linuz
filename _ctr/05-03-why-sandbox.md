---
title: "Why sandbox"
order: 3
level: runtimes
summary: "When a shared kernel is not enough: sensitive and untrusted workloads, containers against VMs, and the spectrum from a plain container to a full VM."
topics: ["threat model", "shared kernel", "attack surface", "isolation spectrum"]
takeaways:
  - "Sandbox sensitive workloads (a neighbour's breakout must not reach them) and untrusted ones (they must not reach neighbours)."
  - "Seccomp and LSMs filter access to the shared kernel; the kernel code behind the filter stays shared."
  - "A VM needs a guest kernel bug and a hypervisor bug to escape, so it is a stronger wall, not a perfect one."
  - "Three routes: filter (hardened container), reimplement the kernel (gVisor), or virtualise (Kata, Firecracker)."
  - "Ask three questions: sensitive asset, untrusted input, past serious bugs; put the yeses on dedicated nodes after cheap controls."
---

## Two reasons to isolate harder

A normal container trusts the host kernel to keep it in its box. For most workloads that is a fair deal. There are two cases where it is not:

| Case | Meaning | Examples |
|---|---|---|
| **Sensitive** workload | the code or data is valuable, so a neighbour's breakout must not reach it | payment and fraud systems, pricing engines, personal data, ML models, keys |
| **Untrusted** workload | the code or its input may be hostile, so it must not reach its neighbours | customer-submitted code, CI builds of outside pull requests, file converters and parsers (PDF, video, images), software with a known unpatched bug |

For the untrusted case the threat is the workload itself. Complex file formats cannot be "sanitised" like an integer: the parser library decides, and parsers have a long record of bugs that run attacker code. A job that converts uploaded files is a good candidate for a sandbox, because a bug there is expected, not exotic.

A short threat model for a sandboxed workload:

1. Hostile input triggers a bug and the attacker runs code in the workload.
2. The attacker tries to reach the host kernel through system calls (shared-kernel bug, previous module).
3. Or tries to steal data from the sensitive pod next door on the same node.
4. Or attacks the sandbox itself: new code is less tested, and it has bugs too.

## Why a shared kernel is the issue

The whole Linux kernel interface is the attack surface: hundreds of system calls, `ioctl`s, `/proc` and `/sys`, plus netlink, BPF, filesystems and many drivers, written mostly in C. Memory-safety bugs of the same few kinds appear in it year after year. Namespaces, cgroups, seccomp and LSMs reduce what a container can reach, but they filter access to that one kernel: the code behind the filter stays shared.

A **virtual machine** changes the shape of the problem. Each VM boots its own **guest kernel**, and the host sees only a small, well-defined interface: the CPU's virtualisation instructions, memory mappings and a few emulated devices. Attacking the host now means breaking out of the guest kernel and then the hypervisor. The Linux course covers how they work in [Hypervisors]({{ site.baseurl }}{% link _modules/17-01-hypervisors.md %}) and the cost in [VM overhead]({{ site.baseurl }}{% link _perf/11-02-vm-overhead.md %}).

| | Container | VM |
|---|---|---|
| Kernel | host kernel, shared | own guest kernel |
| What the workload talks to | the host kernel's whole system call API | emulated or virtio devices and the hypervisor |
| Start | milliseconds | seconds for a classic VM |
| Memory cost | close to none | a guest kernel and page cache per VM |
| Escape needs | one kernel (or runtime) bug | a guest kernel bug **and** a hypervisor or VMM bug |

> **Note:** a VM is a stronger wall, not a perfect one. Hypervisors and device emulators have had escape bugs, and CPU side channels cross VM boundaries ([Transient execution]({{ site.baseurl }}{% link _sec/06-08-exploit-patterns.md %}) in Security Engineering). The claim is "fewer and better-tested paths", nothing more.

## Three ways to cut the kernel's reach

Sandboxes take one of three routes, and many mix them:

| Route | Idea | Example |
|---|---|---|
| **Filter** | keep the shared kernel, allow fewer calls | seccomp, LSMs: a hardened container |
| **Reimplement** | a program in user space pretends to be the kernel and makes only a few real host calls | gVisor |
| **Virtualise** | give the workload its own kernel on hardware virtualisation, with a minimal VMM | Kata Containers, Firecracker |

The reimplementing and virtualising sandboxes are written mostly in Go and Rust. Both languages prevent whole classes of memory bugs that C allows, so the sandbox's own code is less likely to hold such bugs.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="A spectrum of isolation from left to right: a plain runc container with a shared kernel, a hardened container with seccomp and an LSM profile, gVisor with a kernel written in Go, a microVM such as Kata or Firecracker with a guest kernel, and a full VM on QEMU and KVM. Isolation and cost both increase from left to right.">
    <defs><marker id="sb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M1 160H755" marker-end="url(#sb-head)" />
    <text class="edge-label" x="380" y="186">more isolation, more start time and overhead</text>
    <g class="node node--proc"><rect x="1" y="30" width="140" height="60" rx="8" /><text x="71" y="50">runc</text><text x="71" y="70">shared kernel</text></g>
    <g class="node node--proc"><rect x="156" y="30" width="140" height="60" rx="8" /><text x="226" y="50">hardened</text><text x="226" y="70">seccomp + LSM</text></g>
    <g class="node node--ok"><rect x="311" y="30" width="140" height="60" rx="8" /><text x="381" y="50">gVisor</text><text x="381" y="70">kernel in Go</text></g>
    <g class="node node--ok"><rect x="466" y="30" width="140" height="60" rx="8" /><text x="536" y="50">microVM</text><text x="536" y="70">guest kernel</text></g>
    <g class="node node--muted"><rect x="621" y="30" width="138" height="60" rx="8" /><text x="690" y="50">full VM</text><text x="690" y="70">QEMU + KVM</text></g>
    <g class="node node--call"><rect x="1" y="108" width="140" height="34" rx="8" /><text x="71" y="125">whole API</text></g>
    <g class="node node--call"><rect x="156" y="108" width="140" height="34" rx="8" /><text x="226" y="125">filtered API</text></g>
    <g class="node node--call"><rect x="311" y="108" width="140" height="34" rx="8" /><text x="381" y="125">few host calls</text></g>
    <g class="node node--call"><rect x="466" y="108" width="140" height="34" rx="8" /><text x="536" y="125">virtio, VMM</text></g>
    <g class="node node--call"><rect x="621" y="108" width="138" height="34" rx="8" /><text x="690" y="125">emulated PC</text></g>
  </svg>
  <figcaption>The lower row is what the workload can touch on the host; it shrinks, then changes kind</figcaption>
</figure>

## Which workloads need it

Ask three questions of each workload. A "yes" to any of them is a reason to consider a sandbox:

1. Does it handle a sensitive or high-value asset?
2. Does it take untrusted input or traffic?
3. Has it had serious vulnerabilities before?

Put the "yes" workloads on **dedicated nodes** with their own sandbox runtime. That also protects against mistakes in Kubernetes settings, but only after the cheap controls are in place: an unpatched, internet-facing web tier is a bigger risk than a kernel zero-day, so fix those first.

> **Note:** the sandbox modules here are about the node. Who may ask for one in a Pod, and how to enforce it, belongs to the Pod security section.

## The same idea, from hardware

Confidential computing goes one step further and also hides the guest from the host operator, with encrypted VM memory. See [Rings and enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %}); the sandbox modules mention how it combines with Kata.

> **Key idea:** a shared kernel is a shared attack surface; for sensitive or untrusted workloads, move the boundary from "kernel filters" to "a kernel written in a safer language" or "a kernel of their own", and accept the cost.
