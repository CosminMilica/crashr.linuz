---
title: "Other designs"
order: 6
level: os-internals
summary: "Profile-guided kernels, unikernels, microkernels and hybrids, distributed OSes, and how to compare kernels fairly."
topics: ["PGO", "unikernel", "microkernel", "benchmarks"]
takeaways:
  - "Profile-guided optimization replaces compiler guesses with a real profile of your workload."
  - "Kernel designs move the line between user and kernel mode, and each boundary crossing has a price."
  - "A unikernel has no `top`, `perf` or SSH inside, so profile from outside or build it in."
  - "Published kernel comparisons are mostly micro-benchmarks and mislead easily."
  - "A fair comparison uses the real workload, tunes each kernel, and explains every difference."
---

## Profile-guided kernels

A compiler guesses which code paths are hot. **Profile-guided optimization** (PGO, also called feedback-directed optimization, FDO) replaces the guesses with a real profile, so it can inline, lay out and order code for the workload you actually run.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 108" role="img" aria-label="Run the kernel in production, take a CPU profile, recompile the kernel with that profile, deploy it, and repeat when the workload changes.">
    <defs><marker id="other-pgo-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M149 30H189" marker-end="url(#other-pgo-head)" />
    <path class="edge" d="M339 30H379" marker-end="url(#other-pgo-head)" />
    <path class="edge" d="M529 30H569" marker-end="url(#other-pgo-head)" />
    <path class="edge" d="M645 50V80H75V52" marker-end="url(#other-pgo-head)" />
    <text class="edge-label" x="360" y="100">repeat when the workload changes</text>
    <g class="node node--proc"><rect x="1" y="10" width="148" height="40" rx="8" /><text x="75" y="30">production</text></g>
    <g class="node node--call"><rect x="191" y="10" width="148" height="40" rx="8" /><text x="265" y="30">CPU profile</text></g>
    <g class="node node--call"><rect x="381" y="10" width="148" height="40" rx="8" /><text x="455" y="30">recompile</text></g>
    <g class="node node--ok"><rect x="571" y="10" width="148" height="40" rx="8" /><text x="645" y="30">deploy</text></g>
  </svg>
  <figcaption>A PGO kernel is tuned for one workload, by measuring that workload</figcaption>
</figure>

| Technique | What it does |
|---|---|
| **PGO** with instrumentation | build a special kernel that counts branches, run it, rebuild with the counts |
| **AutoFDO** | sample a normal kernel with `perf`, convert the profile, rebuild. No special kernel needed |
| **LTO** (link-time optimization) | optimize across the whole kernel at link time, not one file at a time |

Large operators report gains from a few percent up to around 20% with PGO and LTO together. Mainline Linux supports Clang LTO builds (5.12) and Clang AutoFDO and Propeller builds (6.13). Language runtimes such as the JVM do the same thing automatically: their JIT compilers recompile hot methods using live profiles.

## Kernel models

Linux is monolithic. Other designs move the line between user and kernel mode:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 252" role="img" aria-label="Three kernel models. Monolithic: apps in user mode; scheduler and memory, file systems, network stack and drivers all in the kernel. Microkernel: apps, file systems, network stack and drivers in user mode; only IPC, memory and threads in the kernel. Unikernel: the app, its libraries and kernel code compiled into one program that runs on a hypervisor.">
    <text class="edge-label" x="114" y="16">monolithic</text>
    <text class="edge-label" x="361" y="16">microkernel</text>
    <text class="edge-label" x="607" y="16">unikernel</text>
    <g class="node node--proc"><rect x="1" y="30" width="226" height="36" rx="8" /><text x="114" y="48">apps</text></g>
    <g class="node node--call"><rect x="1" y="75" width="226" height="36" rx="8" /><text x="114" y="93">scheduler, memory</text></g>
    <g class="node node--call"><rect x="1" y="120" width="226" height="36" rx="8" /><text x="114" y="138">file systems</text></g>
    <g class="node node--call"><rect x="1" y="165" width="226" height="36" rx="8" /><text x="114" y="183">network stack</text></g>
    <g class="node node--call"><rect x="1" y="210" width="226" height="36" rx="8" /><text x="114" y="228">drivers</text></g>
    <g class="node node--proc"><rect x="248" y="30" width="226" height="36" rx="8" /><text x="361" y="48">apps</text></g>
    <g class="node node--proc"><rect x="248" y="75" width="226" height="36" rx="8" /><text x="361" y="93">file systems</text></g>
    <g class="node node--proc"><rect x="248" y="120" width="226" height="36" rx="8" /><text x="361" y="138">network stack</text></g>
    <g class="node node--proc"><rect x="248" y="165" width="226" height="36" rx="8" /><text x="361" y="183">drivers</text></g>
    <g class="node node--call"><rect x="248" y="210" width="226" height="36" rx="8" /><text x="361" y="228">IPC, memory, threads</text></g>
    <g class="node node--ok"><rect x="495" y="30" width="224" height="171" rx="8" /><text x="607" y="96">one program:</text><text x="607" y="116">app, libraries,</text><text x="607" y="136">kernel code</text></g>
    <g class="node node--muted"><rect x="495" y="210" width="224" height="36" rx="8" /><text x="607" y="228">hypervisor</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user mode <span class="flow-key flow-key--call"></span>kernel mode · teal: single address space</figcaption>
</figure>

| Model | Idea | Performance trade-off | Examples |
|---|---|---|---|
| **monolithic** | all OS services in one kernel program | direct function calls, fast; one bad driver can crash everything | Linux, FreeBSD |
| **microkernel** | the kernel only does IPC, memory and threads; file systems, network and drivers are user processes | each I/O needs extra messages (IPC) between processes, slower; a crashed driver restarts alone | QNX, MINIX 3, seL4 |
| **hybrid** | a microkernel design with the hot services moved back into kernel space | close to monolithic speed, keeps some modularity | Windows NT, macOS XNU |
| **unikernel** | the app, its libraries and just enough kernel compiled into one image, one address space | less code, more cache hits, fast boot, smaller attack surface; no shell or tools inside to debug with | MirageOS, Unikraft |

> **Note:** a unikernel has no `top`, `perf` or SSH inside. Profiling has to happen from outside, through the hypervisor, or be built in before you ship.

## Distributed operating systems

A **distributed OS** runs one system image across many networked machines, usually with a microkernel on each node. Plan 9 and Inferno from Bell Labs are the best-known examples. The idea never went mainstream. Today's answer to "more machines" is the cloud pattern: many identical, independent OS instances behind a load balancer, added and removed with the load.

## Comparing kernels

Which kernel is fastest depends on the workload and how much of its time is in the kernel at all. Linux is the usual winner thanks to the work poured into it, its driver support and the size of the community finding and fixing problems; every one of the TOP500 supercomputers has run Linux since 2017. There are exceptions, such as FreeBSD in some high-throughput content delivery networks.

Most published comparisons are **micro-benchmarks**, and they mislead easily: one kernel may be much faster at a syscall your application never makes, or makes with different flags. A fair comparison:

1. Uses the real workload, or a faithful replay of it, on identical hardware.
2. Tunes **each** kernel. Linux has so many tunables that many systems run on defaults that suit nobody.
3. Explains every difference with analysis while the benchmark runs (active benchmarking, covered in the benchmarking section later in the course), instead of trusting the final number.

Expect it to take days or weeks, not an afternoon.

> **Key idea:** design choices move work between user space and the kernel, and every boundary crossing has a price. When comparing kernels, tune both and explain the gap before believing it.
