---
title: "CPU models"
order: 2
level: cpus
summary: "Three simple pictures: how a chip becomes many CPUs, how caches get bigger and slower, and where runnable threads wait."
topics: ["topology", "CPU caches", "run queue", "CPU affinity"]
takeaways:
  - "A processor with 4 cores and 2 threads per core looks like 8 CPUs to the kernel."
  - "`lscpu -e` and `lstopo` show the topology the kernel uses to place threads."
  - "The closer a cache is to the core, the smaller and faster it is."
  - "Linux keeps one run queue per CPU, which avoids lock fights and keeps threads near their caches and memory."
  - "Run queue length is a key sign of CPU saturation; the wait is scheduler latency."
---

## One chip, many CPUs

Take a processor with 4 cores and 2 hardware threads per core. Every hardware thread is a logical CPU, so the kernel sees 8 CPUs:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 262" role="img" aria-label="A processor holds four cores, each with two hardware threads, and a shared L3 cache. Each hardware thread appears to the operating system as one CPU, numbered 0 to 7.">
    <g class="node node--muted"><rect x="1" y="66" width="718" height="194" rx="10" /><text x="360" y="86">processor</text></g>
    <g class="node node--ok"><rect x="20" y="1" width="70" height="40" rx="8" /><text x="55" y="21">CPU 0</text></g>
    <g class="node node--ok"><rect x="96" y="1" width="70" height="40" rx="8" /><text x="131" y="21">CPU 1</text></g>
    <g class="node node--ok"><rect x="198" y="1" width="70" height="40" rx="8" /><text x="233" y="21">CPU 2</text></g>
    <g class="node node--ok"><rect x="274" y="1" width="70" height="40" rx="8" /><text x="309" y="21">CPU 3</text></g>
    <g class="node node--ok"><rect x="376" y="1" width="70" height="40" rx="8" /><text x="411" y="21">CPU 4</text></g>
    <g class="node node--ok"><rect x="452" y="1" width="70" height="40" rx="8" /><text x="487" y="21">CPU 5</text></g>
    <g class="node node--ok"><rect x="554" y="1" width="70" height="40" rx="8" /><text x="589" y="21">CPU 6</text></g>
    <g class="node node--ok"><rect x="630" y="1" width="70" height="40" rx="8" /><text x="665" y="21">CPU 7</text></g>
    <g class="node node--proc"><rect x="10" y="104" width="166" height="92" rx="8" /><text x="93" y="178">core 0</text></g>
    <g class="node node--proc"><rect x="188" y="104" width="166" height="92" rx="8" /><text x="271" y="178">core 1</text></g>
    <g class="node node--proc"><rect x="366" y="104" width="166" height="92" rx="8" /><text x="449" y="178">core 2</text></g>
    <g class="node node--proc"><rect x="544" y="104" width="166" height="92" rx="8" /><text x="627" y="178">core 3</text></g>
    <path class="edge" d="M55 112V41M131 112V41M233 112V41M309 112V41M411 112V41M487 112V41M589 112V41M665 112V41" />
    <g class="node node--muted"><rect x="20" y="112" width="70" height="40" rx="6" /><text x="55" y="132">T0</text></g>
    <g class="node node--muted"><rect x="96" y="112" width="70" height="40" rx="6" /><text x="131" y="132">T1</text></g>
    <g class="node node--muted"><rect x="198" y="112" width="70" height="40" rx="6" /><text x="233" y="132">T0</text></g>
    <g class="node node--muted"><rect x="274" y="112" width="70" height="40" rx="6" /><text x="309" y="132">T1</text></g>
    <g class="node node--muted"><rect x="376" y="112" width="70" height="40" rx="6" /><text x="411" y="132">T0</text></g>
    <g class="node node--muted"><rect x="452" y="112" width="70" height="40" rx="6" /><text x="487" y="132">T1</text></g>
    <g class="node node--muted"><rect x="554" y="112" width="70" height="40" rx="6" /><text x="589" y="132">T0</text></g>
    <g class="node node--muted"><rect x="630" y="112" width="70" height="40" rx="6" /><text x="665" y="132">T1</text></g>
    <g class="node node--call"><rect x="10" y="208" width="700" height="40" rx="8" /><text x="360" y="228">shared L3 cache</text></g>
  </svg>
  <figcaption>Each core has its own L1 and L2 caches; the hardware threads of a core share them</figcaption>
</figure>

The kernel also knows the **topology**: which CPUs share a core, which share a cache, which sit on the same socket. It uses this to place threads well. To see it:

| Command | Shows |
|---|---|
| `lscpu -e` | one line per CPU with its core, socket and NUMA node |
| `lstopo` | a drawing of the whole topology (package `hwloc`) |
| `cat /sys/devices/system/cpu/cpu0/topology/thread_siblings_list` | the CPUs sharing a core with CPU 0, e.g. `0,32` |

## Caches: small and fast, or big and slow

Main memory is far slower than the CPU. Processors hide this with several levels of cache. The closer a cache is to the core, the smaller and faster it is:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 132" role="img" aria-label="From left to right: the core, the L1 cache of tens of kilobytes, the L2 cache of one to two megabytes, the shared L3 cache of tens to hundreds of megabytes, and main memory of gigabytes to terabytes. Each level is bigger and slower than the one before.">
    <defs><marker id="cmodels-size-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M80 108H700" marker-end="url(#cmodels-size-head)" />
    <text class="edge-label" x="400" y="126">bigger and slower</text>
    <g class="node node--proc"><rect x="1" y="20" width="80" height="44" rx="8" /><text x="41" y="42">core</text></g>
    <g class="node node--ok"><rect x="101" y="17" width="100" height="50" rx="8" /><text x="151" y="42">L1</text></g>
    <g class="node node--ok"><rect x="221" y="12" width="120" height="60" rx="8" /><text x="281" y="42">L2</text></g>
    <g class="node node--call"><rect x="361" y="7" width="150" height="70" rx="8" /><text x="436" y="42">L3</text></g>
    <g class="node node--muted"><rect x="531" y="1" width="188" height="82" rx="8" /><text x="625" y="42">main memory</text></g>
    <text class="edge-label" x="151" y="96">tens of KB</text>
    <text class="edge-label" x="281" y="96">1-2 MB</text>
    <text class="edge-label" x="436" y="96">32 MB and up</text>
    <text class="edge-label" x="625" y="96">GB to TB</text>
  </svg>
  <figcaption>L1 and L2 are per core, L3 is shared by all cores on the chip</figcaption>
</figure>

Which levels exist, how big they are and what they share depends on the processor. `lscpu --caches` shows yours. The details and latencies are in [CPU hardware]({{ site.baseurl }}{% link _perf/06-05-cpu-hardware.md %}).

## Run queues

Runnable threads wait in a run queue until the scheduler puts them on a CPU. Linux keeps **one run queue per CPU**:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="CPU 0 has a run queue with four waiting threads in front of it; the time they wait is scheduler latency. CPU 1 has one waiting thread.">
    <defs><marker id="cmodels-rq-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M326 30H418" marker-end="url(#cmodels-rq-head)" />
    <path class="edge" d="M326 125H418" marker-end="url(#cmodels-rq-head)" />
    <path class="edge" d="M170 58V68H324V58" />
    <text class="edge-label" x="70" y="34">CPU 0 queue</text>
    <text class="edge-label" x="70" y="129">CPU 1 queue</text>
    <text class="edge-label" x="247" y="86">wait: scheduler latency</text>
    <g class="node node--call"><rect x="170" y="13" width="34" height="34" rx="6" /></g>
    <g class="node node--call"><rect x="210" y="13" width="34" height="34" rx="6" /></g>
    <g class="node node--call"><rect x="250" y="13" width="34" height="34" rx="6" /></g>
    <g class="node node--call"><rect x="290" y="13" width="34" height="34" rx="6" /></g>
    <g class="node node--call"><rect x="290" y="108" width="34" height="34" rx="6" /></g>
    <g class="node node--ok"><rect x="420" y="8" width="200" height="44" rx="8" /><text x="520" y="30">CPU 0: running</text></g>
    <g class="node node--ok"><rect x="420" y="103" width="200" height="44" rx="8" /><text x="520" y="125">CPU 1: running</text></g>
  </svg>
  <figcaption>Four threads queued on CPU 0 at this instant: a sign that CPU 0 is saturated</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **run queue length** | how many threads are ready and waiting. A key sign of CPU saturation |
| **scheduler latency** | the time a ready thread waits for a CPU. Also called run queue latency |
| **cache warmth** | a CPU's caches still hold the data a thread used last time it ran there |
| **CPU affinity** | the scheduler's habit of keeping a thread on the same CPU, so its caches stay warm |

Per-CPU queues have two more benefits: CPUs don't fight over one shared lock to pick their next thread, and on NUMA systems threads stay close to their memory.

> **Key idea:** the kernel sees every hardware thread as a CPU, caches trade size for speed, and threads that are ready but waiting in a per-CPU run queue are the first sign of CPU saturation.
