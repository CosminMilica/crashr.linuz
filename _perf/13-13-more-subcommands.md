---
title: "More subcommands"
order: 13
level: perf
summary: "Specialist perf subcommands for scheduling, caches, memory, locks and VMs, hardware instruction tracing, and where to read more."
topics: ["perf c2c", "perf lock", "intel_pt", "man perf"]
takeaways:
  - "`perf c2c` finds false sharing and `perf mem` shows where loads were served; both need PEBS, IBS or SPE hardware."
  - "`perf lock contention -a -b` uses BPF and works on normal kernels."
  - "`perf diff` compares two profiles and `perf archive` carries symbols to another machine."
  - "Intel PT (`intel_pt/cyc/u`) records every branch so perf can rebuild each instruction, with extreme detail."
  - "perf changes each release; check `perf version` and `man perf-NAME` when a guide's option fails."
---

## Specialist tools

Beyond `stat`, `record`, `report`, `script` and `trace`, perf bundles tools for one resource each. They all build on the same events.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="perf subcommands grouped by resource. CPU: perf sched and perf c2c. Memory: perf mem and perf kmem. Locks: perf lock. Kernel: perf kwork and perf ftrace. Virtual machines: perf kvm.">
    <path class="edge" d="M380 40V56M76 56H684M76 56V70M228 56V70M380 56V70M532 56V70M684 56V70" />
    <path class="edge" d="M76 104V120M228 104V120M380 104V120M532 104V120M684 104V120" />
    <path class="edge" d="M76 154V170M228 154V170M532 154V170" />
    <g class="node node--call"><rect x="330" y="6" width="100" height="34" rx="8" /><text x="380" y="23">perf</text></g>
    <g class="node node--proc"><rect x="6" y="70" width="140" height="34" rx="8" /><text x="76" y="87">CPU</text></g>
    <g class="node node--proc"><rect x="158" y="70" width="140" height="34" rx="8" /><text x="228" y="87">memory</text></g>
    <g class="node node--proc"><rect x="310" y="70" width="140" height="34" rx="8" /><text x="380" y="87">locks</text></g>
    <g class="node node--proc"><rect x="462" y="70" width="140" height="34" rx="8" /><text x="532" y="87">kernel</text></g>
    <g class="node node--proc"><rect x="614" y="70" width="140" height="34" rx="8" /><text x="684" y="87">VMs</text></g>
    <g class="node node--muted"><rect x="6" y="120" width="140" height="34" rx="8" /><text x="76" y="137">perf sched</text></g>
    <g class="node node--muted"><rect x="6" y="170" width="140" height="34" rx="8" /><text x="76" y="187">perf c2c</text></g>
    <g class="node node--muted"><rect x="158" y="120" width="140" height="34" rx="8" /><text x="228" y="137">perf mem</text></g>
    <g class="node node--muted"><rect x="158" y="170" width="140" height="34" rx="8" /><text x="228" y="187">perf kmem</text></g>
    <g class="node node--muted"><rect x="310" y="120" width="140" height="34" rx="8" /><text x="380" y="137">perf lock</text></g>
    <g class="node node--muted"><rect x="462" y="120" width="140" height="34" rx="8" /><text x="532" y="137">perf kwork</text></g>
    <g class="node node--muted"><rect x="462" y="170" width="140" height="34" rx="8" /><text x="532" y="187">perf ftrace</text></g>
    <g class="node node--muted"><rect x="614" y="120" width="140" height="34" rx="8" /><text x="684" y="137">perf kvm</text></g>
  </svg>
  <figcaption>One subcommand per question; run perf help NAME for each</figcaption>
</figure>

| Subcommand | Answers |
|---|---|
| `perf sched` | how long threads wait for a CPU (`latency`, `timehist`); shown in [perf & PMCs]({{ site.baseurl }}{% link _perf/06-09-perf-and-pmcs.md %}) |
| `perf c2c` | which cache lines bounce between CPUs, including **false sharing** (two threads writing different variables on the same line) |
| `perf mem` | where sampled loads and stores were served (L1, LLC, local or remote DRAM) and how long they took |
| `perf kmem` | kernel memory allocations: slab caches and pages |
| `perf lock` | which kernel locks are contended, and for how long |
| `perf kwork` | time the kernel spends in interrupts, softirqs and workqueues |
| `perf ftrace` | a front end to the kernel's ftrace, e.g. `perf ftrace latency -T FUNC` for a latency histogram of one function |
| `perf kvm` | KVM guests seen from the host, e.g. `perf kvm stat` for VM exits |
| `perf top` | a live, `top`-like CPU profile |
| `perf diff` | compare two `perf.data` files, e.g. before and after a change |
| `perf archive` | pack the binaries' symbols with `perf.data`, to analyze it on another machine |

`perf c2c` and `perf mem` need memory-sampling hardware: PEBS on Intel, IBS on AMD, SPE on Arm. Cloud VMs rarely expose it.

> **Note:** the book's `perf lock` needs a kernel built with lock debugging, which production kernels are not. Current perf adds `perf lock contention -a -b`, which uses BPF and works on normal kernels.

## BPF and hardware tracing

The book mentions running BPF programs on events (`perf record -e prog.c`). perf removed that feature in 2023; write such tools with bpftrace or BCC instead. perf still uses BPF inside for some features, such as `perf record --off-cpu`, `perf lock contention -b` and `perf stat --bpf-counters`.

**Hardware tracing** records the path of every branch the CPU takes, so perf can rebuild each executed instruction. Intel calls it **Processor Trace** (PT); Arm has **CoreSight** (`cs_etm//`). Record user-mode execution of `date` with cycle timing:

```
# perf record -e intel_pt/cyc/u -- date
# perf script --call-trace | head          # calls only
# perf script --insn-trace=disasm | head   # every instruction, as assembly
```

`--insn-trace=disasm` needs a recent perf; older versions print raw bytes with `--insn-trace`, and decode them with Intel's XED tool (`--insn-trace --xed`). The detail is extreme: a single `date` run gives a few hundred thousand lines. Use it for short, precise questions, and expect it to be missing in most VMs.

## Documentation

| Where | What you get |
|---|---|
| `man perf-record` | full manual for one subcommand: every subcommand has a `perf-NAME` page, from `tools/perf/Documentation` in the kernel source |
| `perf help record`, `perf record -h` | the same man page / a short option list |
| `perf list` | the events this machine supports |
| `perf version --build-options` | which optional features your perf was built with (BPF, DWARF unwinding, zstd...) |
| [perfwiki.github.io](https://perfwiki.github.io/main/) | the official perf wiki and tutorial (formerly perf.wiki.kernel.org) |
| [brendangregg.com/perf.html](https://www.brendangregg.com/perf.html) | a long list of one-liners and examples |
| [KernelNewbies](https://kernelnewbies.org/LinuxVersions) | each kernel's changelog, with a section on perf |

perf changes with every kernel release, and distributions ship the perf that matches their kernel. When an option from a guide fails, check `perf version` and the man page on your machine first.

> **Key idea:** perf has a subcommand for most resources (`sched`, `c2c`, `mem`, `lock`, `kvm`) and can even trace every instruction with Intel PT. Your own `man perf-NAME` pages are the reference for the perf version you actually have.
