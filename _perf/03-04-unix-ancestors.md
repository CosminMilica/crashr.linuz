---
title: "Unix ancestors"
order: 4
level: os-internals
summary: "The performance ideas Linux inherited from Unix, BSD and Solaris, and where they live today."
topics: ["Unix", "BSD", "Solaris", "syscalls"]
takeaways:
  - "Most kernel speed features came from Unix, BSD and Solaris before Linux."
  - "BSD brought paged virtual memory, demand paging and the sockets API; jails became containers."
  - "Solaris brought VFS, the slab allocator and DTrace, the ancestor of BPF tracing."
  - "Unix Version 7 had about 50 system calls; Linux has several hundred, each one more to learn and debug."
---

## What differs between kernels

Unix-like kernels share processes, system calls, files and a global namespace. For performance, they differ in:

- the file systems they support
- the system call interface: how many calls, which flags
- the network stack design
- real-time support
- the scheduling algorithms for CPUs, disk I/O and the network

The interface keeps growing. Unix Version 7 documented about 50 system calls; Linux today has several hundred, plus `ioctl()` commands, `/proc` and `/sys` files and BPF helpers. Every addition is something more to learn, tune and debug.

## The family tree

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 212" role="img" aria-label="Multics led to Unix in 1969. Unix led to BSD in 1978, then FreeBSD, and to System V, then Solaris. MINIX, from 1987, inspired Linux in 1991.">
    <defs><marker id="unix-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 30H191" marker-end="url(#unix-head)" />
    <path class="edge" d="M333 30H383" marker-end="url(#unix-head)" />
    <path class="edge" d="M525 30H575" marker-end="url(#unix-head)" />
    <path class="edge" d="M263 50V110H383" marker-end="url(#unix-head)" />
    <path class="edge" d="M525 110H575" marker-end="url(#unix-head)" />
    <path class="edge" d="M141 190H575" marker-end="url(#unix-head)" />
    <text class="edge-label" x="358" y="180">inspired, no shared code</text>
    <g class="node node--muted"><rect x="1" y="10" width="140" height="40" rx="8" /><text x="71" y="30">Multics</text></g>
    <g class="node node--proc"><rect x="193" y="10" width="140" height="40" rx="8" /><text x="263" y="30">Unix 1969</text></g>
    <g class="node node--proc"><rect x="385" y="10" width="140" height="40" rx="8" /><text x="455" y="30">BSD 1978</text></g>
    <g class="node node--proc"><rect x="577" y="10" width="140" height="40" rx="8" /><text x="647" y="30">FreeBSD</text></g>
    <g class="node node--proc"><rect x="385" y="90" width="140" height="40" rx="8" /><text x="455" y="110">System V</text></g>
    <g class="node node--proc"><rect x="577" y="90" width="140" height="40" rx="8" /><text x="647" y="110">Solaris</text></g>
    <g class="node node--muted"><rect x="1" y="170" width="140" height="40" rx="8" /><text x="71" y="190">MINIX 1987</text></g>
    <g class="node node--ok"><rect x="577" y="170" width="140" height="40" rx="8" /><text x="647" y="190">Linux 1991</text></g>
  </svg>
  <figcaption>Linux reimplemented the ideas of every branch from scratch</figcaption>
</figure>

## Unix

Early Unix was small on purpose: the kernel should make as few decisions as possible and leave policy to user space. It still had the core performance features:

| Feature | Why it helped |
|---|---|
| multitasking | several processes share the machine, more work done |
| process priorities | important work waits less in the run queue |
| buffer cache | recently used disk blocks stay in memory |
| swapping | idle processes move to disk, busy ones keep RAM |

## BSD and Solaris

The two big branches added most of what we now take for granted:

| Feature | From | On Linux today |
|---|---|---|
| paged virtual memory: move pages, not whole processes | BSD | how all memory management works |
| demand paging: map memory on first use | BSD | standard; see page faults in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}) |
| Fast File System: cylinder groups, less fragmentation | BSD | ideas carried into ext2/3/4 |
| TCP/IP stack and the sockets API | BSD | the [sockets]({{ site.baseurl }}{% link _modules/10-08-sockets.md %}) API every network program uses |
| jails: many guests on one kernel | BSD | [containers]({{ site.baseurl }}{% link _modules/17-02-containers.md %}) (namespaces + cgroups) |
| kernel TLS: encryption inside the kernel | BSD | kTLS |
| VFS: many file system types behind one interface | Solaris | the Linux VFS |
| fully preemptible kernel | Solaris | `preempt=full`, `PREEMPT_RT` |
| SMP: scale across many CPUs | Solaris | standard |
| slab allocator: per-CPU caches of ready objects | Solaris | SLUB, the Linux slab allocator |
| DTrace: safe tracing of everything, in production | Solaris | BPF with bcc and bpftrace |
| Zones: OS-level virtualization | Solaris | containers |
| ZFS | Solaris | OpenZFS on Linux |

FreeBSD is still chosen for some demanding network and storage appliances, and Solaris lives on as Oracle Solaris and the illumos family.

## What Linux took

Linux started in 1991 as a free Unix-like kernel for PCs, written from scratch but with borrowed ideas:

| Source | Ideas |
|---|---|
| Unix | layers, system calls, processes, priorities, virtual memory, one file tree, permissions, device files |
| BSD | paged and demand-paged memory, a fast file system, TCP/IP, sockets |
| Solaris | VFS, NFS, a unified page cache, the slab allocator |
| Plan 9 | `rfork`, which became `clone()`: choose what a new task shares (memory, files, namespaces) |

> **Key idea:** most of what makes a kernel fast (paging, caches, VFS, sockets, slab allocation, preemption, safe tracing) was invented in Unix, BSD and Solaris. Linux gathered those ideas and kept building on them.
