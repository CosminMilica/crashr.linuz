---
title: "CPU hardware"
order: 5
level: cpus
summary: "What is inside a processor: clock and power states, the cache hierarchy and its latencies, the MMU and TLB, interconnects, hardware counters and GPUs."
topics: ["C-states", "L1/L2/L3", "TLB", "PMCs"]
takeaways:
  - "P-states set the clock while running; C-states are sleep, and deep ones such as C6 take tens to hundreds of microseconds to wake."
  - "`turbostat` shows the real clock (`Bzy_MHz`), busy % and C-state residency per CPU."
  - "A cache line is 64 bytes, and coherency makes shared lines slower; false sharing hits threads writing the same line."
  - "A miss in the hierarchy multiplies memory cost, from about 1 ns in L1 to about 100 ns in main memory."
  - "PMCs are few, 4 to 8 programmable ones, so `perf` multiplexes and scales when you ask for more."
---

## Inside a processor

The exact parts depend on the model, but most processors have these:

| Part | What it does |
|---|---|
| **control unit** | fetches and decodes instructions, runs them, stores the results |
| **ALU, FPU, vector units** | integer, floating-point and SIMD arithmetic |
| **registers** | the few values the core works on directly |
| **caches** | L1 and L2 per core, a shared L3 (see below) |
| **MMU and TLB** | translate virtual addresses to physical ones |
| **clock** and **timestamp counter** | the cycle signal, and a counter for high-resolution time (TSC on x86) |
| **microcode** | firmware inside the CPU that turns complex instructions into internal steps. Updates also patch bugs and security holes |
| **temperature sensors** | let the chip throttle when hot, or boost when it has headroom |

## Clock and power states

Processors save power by changing speed and by sleeping when idle. ACPI names the two kinds of state:

| State | Meaning |
|---|---|
| **P-states** | performance states while running: P0 is the fastest (including turbo), higher numbers are slower clocks |
| **C0** | executing instructions |
| **C1** | halted (the `hlt` instruction). Caches kept, wakes up almost instantly |
| **C1E, C2, C3** | deeper sleep, less power, slower wakeup |
| **C6 and deeper** | parts of the core powered off, caches may be flushed. Wakeup takes tens to hundreds of microseconds |

**Turbo** (Intel Turbo Boost, AMD Precision Boost) raises the clock of some cores while the chip stays within its power and temperature limits. So the clock you get depends on how many cores are busy and how hot the chip is.

| Command | Shows |
|---|---|
| `cpupower frequency-info` | the frequency driver, governor and allowed range |
| `turbostat` | real clock (`Bzy_MHz`), busy %, C-state residency and power, per CPU |
| `cpupower idle-info` | the C-states and their wakeup latencies |

```
# turbostat --quiet --show Core,CPU,Busy%,Bzy_MHz,TSC_MHz --interval 5
Core  CPU  Busy%  Bzy_MHz  TSC_MHz
-     -    38.52  3081     2800
0     0    94.10  3093     2800
0     32   13.07  3075     2800
1     1    51.44  3088     2800
```

> **Note:** inside most cloud VMs you can't see or control P-states and C-states; the hypervisor owns them.

## The cache hierarchy

| Cache | Notes |
|---|---|
| **L1 instruction** (I$) and **L1 data** (D$) | per core, tiny and fastest |
| **TLB** | caches address translations, not data (see below) |
| **L2** | per core, a few times slower than L1 |
| **L3** | shared by the cores of a chip (or of a group of cores). Usually the **last-level cache** (LLC), the last stop before main memory |

Rough latencies on a current server, from a core:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 302" role="img" aria-label="A ladder from the core down: L1 at about 1 nanosecond or 4 to 5 cycles, 32 to 64 kilobytes per core; L2 at about 3 to 5 nanoseconds or about 14 cycles, 1 to 2 megabytes per core; L3 at about 10 to 20 nanoseconds or 40 to 70 cycles, tens of megabytes or more, shared; main memory at about 80 to 120 nanoseconds or 300 or more cycles, gigabytes to terabytes. Each miss goes one level down.">
    <defs><marker id="hw-cache-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 50V68" marker-end="url(#hw-cache-head)" />
    <path class="edge" d="M170 110V128" marker-end="url(#hw-cache-head)" />
    <path class="edge" d="M170 170V188" marker-end="url(#hw-cache-head)" />
    <path class="edge" d="M170 230V248" marker-end="url(#hw-cache-head)" />
    <text class="edge-label" x="206" y="123">miss</text>
    <text class="edge-label" x="216" y="183">miss</text>
    <text class="edge-label" x="226" y="243">miss</text>
    <g class="node node--proc"><rect x="100" y="10" width="140" height="40" rx="8" /><text x="170" y="30">core</text></g>
    <g class="node node--ok"><rect x="80" y="70" width="180" height="40" rx="8" /><text x="170" y="90">L1 (I + D)</text></g>
    <g class="node node--ok"><rect x="60" y="130" width="220" height="40" rx="8" /><text x="170" y="150">L2</text></g>
    <g class="node node--call"><rect x="40" y="190" width="260" height="40" rx="8" /><text x="170" y="210">L3 = LLC</text></g>
    <g class="node node--muted"><rect x="20" y="250" width="300" height="40" rx="8" /><text x="170" y="270">main memory</text></g>
    <text class="edge-label" x="534" y="35">registers: no wait</text>
    <text class="edge-label" x="534" y="95">~1 ns, 4-5 cycles, 32-64 KB</text>
    <text class="edge-label" x="534" y="155">~3-5 ns, ~14 cycles, 1-2 MB</text>
    <text class="edge-label" x="534" y="215">~10-20 ns, 40-70 cycles, 32 MB+</text>
    <text class="edge-label" x="534" y="275">~80-120 ns, 300+ cycles, GB-TB</text>
  </svg>
  <figcaption>Every level down costs several times more. Measure your own with a memory latency benchmark</figcaption>
</figure>

A few properties decide how well a cache works:

| Property | Meaning |
|---|---|
| **cache line** | the unit a cache stores and moves: 64 bytes on x86 and most ARM servers. Reading one byte brings in the whole line |
| **associativity** | where a memory address may be stored. *Direct mapped*: one slot (cheap, more conflicts). *Fully associative*: any slot (expensive). Real CPUs use **set associative**: e.g. 8-way means one of 8 slots |
| **coherency** | when one core writes a line, copies in other cores' caches must be invalidated. The hardware does this, but it costs time |

Coherency makes shared data slower: hitting the LLC on a line that another core has just modified costs roughly twice as much as on an unshared line. Two threads writing different variables that happen to sit in the **same** cache line pay this all the time; that is **false sharing**.

```
$ lscpu --caches
NAME ONE-SIZE ALL-SIZE WAYS TYPE        LEVEL SETS PHY-LINE COHERENCY-SIZE
L1d       32K       1M    8 Data            1   64        1             64
L1i       32K       1M    8 Instruction     1   64        1             64
L2       512K      16M    8 Unified         2 1024        1             64
L3        32M     256M   16 Unified         3 32768       1             64
```

## MMU and TLB

The **memory management unit** (MMU) turns every virtual address a program uses into a physical one. It caches recent translations in the **translation lookaside buffer** (TLB):

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 160" role="img" aria-label="A virtual address goes to the TLB. On a hit the TLB gives the physical address. On a miss the hardware walks the page tables in memory and fills the TLB with the result.">
    <defs><marker id="hw-tlb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M183 40H258" marker-end="url(#hw-tlb-head)" />
    <path class="edge" d="M382 40H498" marker-end="url(#hw-tlb-head)" />
    <path class="edge" d="M300 62V108" marker-end="url(#hw-tlb-head)" />
    <path class="edge" d="M340 108V62" marker-end="url(#hw-tlb-head)" />
    <text class="edge-label" x="440" y="30">hit</text>
    <text class="edge-label" x="268" y="90">miss</text>
    <text class="edge-label" x="368" y="90">fill</text>
    <g class="node node--proc"><rect x="1" y="20" width="180" height="40" rx="8" /><text x="91" y="40">virtual address</text></g>
    <g class="node node--call"><rect x="260" y="20" width="120" height="40" rx="8" /><text x="320" y="40">TLB</text></g>
    <g class="node node--ok"><rect x="500" y="20" width="218" height="40" rx="8" /><text x="609" y="40">physical address</text></g>
    <g class="node node--muted"><rect x="210" y="110" width="220" height="40" rx="8" /><text x="320" y="130">walk page tables</text></g>
  </svg>
  <figcaption>A TLB miss costs extra memory reads before the real access even starts</figcaption>
</figure>

The **page tables** live in main memory; the kernel maintains them and, on current CPUs, the MMU walks them in hardware on a miss. The TLB has a limited number of entries, so programs that touch lots of memory miss often. **Huge pages** (2 MB or 1 GB instead of 4 KB) let each entry cover much more memory. More on this in the Memory section.

## Interconnects

A server with several sockets links them with a fast point-to-point **interconnect**: Intel UPI, AMD Infinity Fabric, or ARM's CoreLink and CMN designs. (Old systems shared one front-side bus, which stopped scaling.) Each socket has its own memory, so the system is **NUMA**:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 124" role="img" aria-label="Socket 0 has local memory 0 and socket 1 has local memory 1. The sockets are connected by an interconnect. Socket 0 reaching memory 1 goes over the interconnect and is slower.">
    <defs><marker id="hw-numa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 52H180M320 52H400M540 52H559" />
    <path class="edge" d="M250 74V100H639V76" style="stroke-dasharray: 5 4" marker-end="url(#hw-numa-head)" />
    <text class="edge-label" x="170" y="20">local</text>
    <text class="edge-label" x="360" y="20">interconnect</text>
    <text class="edge-label" x="550" y="20">local</text>
    <text class="edge-label" x="445" y="118">remote access: slower</text>
    <g class="node node--muted"><rect x="1" y="30" width="160" height="44" rx="8" /><text x="81" y="52">memory 0</text></g>
    <g class="node node--proc"><rect x="180" y="30" width="140" height="44" rx="8" /><text x="250" y="52">socket 0</text></g>
    <g class="node node--proc"><rect x="400" y="30" width="140" height="44" rx="8" /><text x="470" y="52">socket 1</text></g>
    <g class="node node--muted"><rect x="559" y="30" width="160" height="44" rx="8" /><text x="639" y="52">memory 1</text></g>
  </svg>
  <figcaption>Memory attached to the other socket takes an extra hop</figcaption>
</figure>

Interconnects are built not to be the bottleneck. When they are, CPUs stall on remote memory and **IPC drops**. Even single-socket chips have internal fabrics, and some (large AMD EPYC parts, for example) can be split into several NUMA nodes. `lscpu` and `numactl --hardware` show the nodes.

## Hardware counters

**Performance monitoring counters** (PMCs) are CPU registers that count low-level events:

| They count | Examples |
|---|---|
| cycles | total, and stall cycles by cause |
| instructions | instructions retired (completed) |
| caches | L1, L2, LLC hits and misses; TLB misses |
| branches | branches and mispredictions |
| memory and other I/O | reads, writes, and the stalls they cause |

Each CPU has only a few: typically a handful of fixed counters (cycles, instructions) plus 4 to 8 programmable ones. Ask for more events than that and `perf` **multiplexes**: it rotates events through the counters and scales the results, shown as a percentage after each count.

```
$ perf list hw cache            # the generic events your CPU supports
# perf stat -e cycles,instructions,cache-misses,branch-misses -a -- sleep 5
```

The vendor manuals list hundreds more model-specific events. Cycle analysis with them is covered in [CPU methods]({{ site.baseurl }}{% link _perf/06-07-cpu-methods.md %}).

## GPUs and other accelerators

A **GPU** runs the highly parallel part of a workload (the "compute kernel"): matrix math for machine learning, image processing, analytics. It has many small cores grouped into **streaming multiprocessors** (SMs), and runs thousands of threads at once.

| | CPU | GPU |
|---|---|---|
| attached | a socket on the board | usually a PCIe card, sometimes on the same chip |
| scaling out | sockets over UPI or Infinity Fabric | GPUs over NVLink or similar |
| cores | a few to a few hundred, each fast and complex | dozens of SMs with thousands of simple cores in total |
| threads | 1 to 2 per core (SMT) | one per simple core, with many more waiting to be swapped in |
| clock | 3 to 5 GHz | lower, about 1 to 2 GHz |
| tools | `perf`, `top`, everything in this section | vendor tools: `nvidia-smi`, Nsight, `rocm-smi` |

Other accelerators include FPGAs, TPUs and NPUs. If a workload uses them, analyze them alongside the CPUs, with their own tools.

> **Key idea:** every miss in the cache hierarchy multiplies the cost of a memory access, from about 1 ns in L1 to about 100 ns in main memory. Clock states, TLB misses and remote NUMA memory add more. Hardware counters are how you see all of this.
