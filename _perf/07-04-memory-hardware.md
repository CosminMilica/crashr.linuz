---
title: "Memory hardware"
order: 4
level: memory
summary: "DRAM and its latency, UMA versus NUMA, DDR generations and memory channels, and how the MMU and TLB translate addresses."
topics: ["DRAM", "NUMA", "DDR5", "TLB"]
takeaways:
  - "A load that misses every cache costs about 100 ns from DRAM, hundreds of CPU cycles."
  - "On NUMA, remote memory costs an extra hop; `numactl --hardware` shows distances (10 local, 21 remote)."
  - "Bandwidth is channels times per-channel rate, so an empty memory channel silently costs its share."
  - "The TLB caches page translations and a miss costs a page table walk of extra memory reads."
  - "TLB reach grows with page size (6 MB at 4 KB, 3 GB at 2 MB), which is why huge pages help big working sets."
---

## DRAM

Main memory is **DRAM** (dynamic random-access memory). Each bit is one capacitor and one transistor, so it is dense and cheap, but:

| Property | Consequence |
|---|---|
| volatile | contents are lost without power |
| capacitors leak | every row is refreshed periodically, which costs a little time |
| far from the core | a main memory access costs about 80 to 120 ns, hundreds of CPU cycles |

Servers range from a few GB to several TB of DRAM; cloud instances from half a GB to tens of TB on the largest memory-optimized types.

## Latency

The memory chips themselves answer in roughly 13 to 17 ns (the **CAS latency** of DDR4 and DDR5). Moving a 64-byte cache line over a 64-bit bus takes several transfers, and the request also passes through the caches, the memory controller and possibly another socket. That is why a load that misses every cache costs around 100 ns.

Caches hide most of it: reads that hit L1 to L3 never reach DRAM, and write-back caches absorb writes too.

## UMA and NUMA

| Design | How CPUs reach memory | Latency |
|---|---|---|
| **UMA** (uniform memory access) | all CPUs share one bus to all memory. Old multi-socket servers | the same from every CPU |
| **NUMA** (non-uniform memory access) | each socket has its own memory controller and memory; sockets are linked by an interconnect | **local** memory is fast, **remote** memory takes an extra hop |

Every current multi-socket server is NUMA, and large single chips can be split into several NUMA nodes too. Each bank of memory with its CPUs is a **node**. The kernel knows the topology and tries to allocate memory on the node where the thread runs.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 162" role="img" aria-label="Node 0 is socket 0 with its local DIMMs, node 1 is socket 1 with its local DIMMs. The sockets are joined by an interconnect, so socket 0 reaches node 1 memory in two hops. A CXL memory expander attached to socket 1 shows up as a third node with memory but no CPUs.">
    <path class="edge" d="M121 40H181M321 40H441M581 40H639M511 60V112" />
    <text class="edge-label" x="151" y="30">local</text>
    <text class="edge-label" x="381" y="30">interconnect</text>
    <text class="edge-label" x="610" y="30">local</text>
    <text class="edge-label" x="466" y="92">CXL link</text>
    <g class="node node--muted"><rect x="1" y="20" width="120" height="40" rx="8" /><text x="61" y="40">DIMMs 0</text></g>
    <g class="node node--proc"><rect x="181" y="20" width="140" height="40" rx="8" /><text x="251" y="40">socket 0</text></g>
    <g class="node node--proc"><rect x="441" y="20" width="140" height="40" rx="8" /><text x="511" y="40">socket 1</text></g>
    <g class="node node--muted"><rect x="639" y="20" width="120" height="40" rx="8" /><text x="699" y="40">DIMMs 1</text></g>
    <g class="node node--call"><rect x="421" y="112" width="180" height="40" rx="8" /><text x="511" y="132">CXL memory</text></g>
  </svg>
  <figcaption>Node 0 and node 1 each have CPUs and memory; a CXL expander adds a node with memory only</figcaption>
</figure>

**CXL** memory expanders are a newer, slower tier: extra memory on a PCIe-like link, shown to Linux as a NUMA node without CPUs. See the nodes and the relative distances between them:

```
$ numactl --hardware
available: 2 nodes (0-1)
node 0 cpus: 0-31 64-95
node 0 size: 257652 MB
node 0 free: 201337 MB
node 1 cpus: 32-63 96-127
node 1 size: 258031 MB
node 1 free: 214802 MB
node distances:
node   0   1
  0:  10  21
  1:  21  10
```

A distance of 10 means local; 21 means remote memory costs about twice as much.

## Buses and channels

Memory is reached in one of three ways:

| Path | Where |
|---|---|
| shared system bus, through a memory controller chip | old UMA systems (the "northbridge") |
| direct: memory controller inside the CPU | single-socket systems |
| direct, plus a CPU interconnect to the other sockets | multi-socket NUMA systems |

The bus speed comes from the **DDR SDRAM** standard: *double data rate* means two transfers per clock, *synchronous* means clocked with the system. Each channel is 64 bits (8 bytes) wide, so peak bandwidth is the transfer rate times 8:

| Standard | Transfers (MT/s) | Peak per channel |
|---|---|---|
| DDR4-3200 | 3200 | 25.6 GB/s |
| DDR5-4800 | 4800 | 38.4 GB/s |
| DDR5-6400 | 6400 | 51.2 GB/s |

Servers use many **channels** in parallel. Total bandwidth = channels × per-channel rate: a socket with 12 channels of DDR5-4800 peaks at about 460 GB/s. Leave a channel empty and you lose its share, which is a common, silent misconfiguration. `dmidecode -t memory` shows the type, speed and slot of each DIMM (on bare metal only).

## CPU caches

| Cache | Indexed by |
|---|---|
| L1 instruction and L1 data, per core | usually virtual addresses |
| L2, then a shared L3 | physical addresses |

Sizes and latencies were covered in the CPUs section.

## MMU and TLB

The **MMU** translates every virtual address into a physical one, one page at a time. Only the page number changes; the offset inside the page passes through untouched:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>0x</code><small>&nbsp;</small></span>
    <span class="part part--1"><code>7f3a9c2b1</code><small>page number: translated</small></span>
    <span class="part part--3"><code>e48</code><small>offset: kept</small></span>
  </div>
  <figcaption>With 4 KB pages the low 12 bits are the offset; the MMU maps the rest to a physical page</figcaption>
</figure>

The translations come from the page tables in main memory. To avoid walking them on every access, the MMU caches recent ones in the **TLB** (translation lookaside buffer), often split into instruction and data TLBs plus a larger shared second level. A TLB miss costs a page table walk: several extra memory reads before the real one.

The TLB has a fixed number of entries, so its **reach** (memory covered without a miss) depends on the page size:

| Page size | Reach of 1,536 entries |
|---|---|
| 4 KB | 6 MB |
| 2 MB | 3 GB |
| 1 GB | 1.5 TB |

That is why **huge pages** help programs with large working sets. x86 supports 4 KB, 2 MB and 1 GB pages, and TLBs often have separate entries for each size. Configuring them is in [Memory tuning]({{ site.baseurl }}{% link _perf/07-10-memory-tuning.md %}).

> **Key idea:** DRAM costs about 100 ns per miss, more on a remote NUMA node. Bandwidth grows with channels, and the TLB's reach grows with page size.
