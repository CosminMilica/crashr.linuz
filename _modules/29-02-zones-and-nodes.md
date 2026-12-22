---
title: "Zones & nodes"
order: 2
level: memory
summary: "How physical memory is grouped: NUMA nodes, then zones inside each node (DMA, DMA32, Normal, Movable, Device), and the watermarks that decide when to reclaim."
topics: ["NUMA node", "zones", "watermarks", "/proc/zoneinfo"]
takeaways:
  - "Memory is grouped by node (closeness to CPUs, NUMA) and then by zone (what addresses it can serve)."
  - "Zones are logical ranges, not different RAM: `ZONE_DMA` and `ZONE_DMA32` serve devices with limited address lines."
  - "The allocator falls back downwards only: a DMA32 request never gets Normal memory, hence `lowmem_reserve`."
  - "`ZONE_HIGHMEM` does not exist on 64-bit kernels; `ZONE_MOVABLE` holds only migratable pages."
  - "Per-zone min, low and high watermarks decide when `kswapd` runs and when allocators must reclaim themselves."
---

## Two levels of grouping

Not all physical memory is equal. Two facts make the kernel sort it:

- On a big machine, memory is attached to particular CPU sockets. A CPU reaches its own memory faster than another socket's. This is **NUMA** (non-uniform memory access).
- Some devices can only address part of the memory (a device with 32 address lines sees only the first 4 GiB).

So the kernel groups pages twice: first by **node**, then by **zone** inside each node.

| Level | Structure | What it groups |
|---|---|---|
| node | `pg_data_t`, also `struct pglist_data` | the memory close to one set of CPUs. A laptop or a VM has one node, node 0 |
| zone | `struct zone` | pages inside a node that share an addressing limit or a purpose |

Both are in `include/linux/mmzone.h`. A node holds an array of its zones (`node_zones`) and, for fallback, ordered lists of zones across all nodes (`node_zonelists`). When an allocation can't be satisfied locally, the list says where to try next.

## The zones

Each zone has a job. A zone only exists when its Kconfig option is on and the hardware needs it:

| Zone | Contains | x86-64 | arm64 |
|---|---|---|---|
| `ZONE_DMA` | memory for the most limited devices | first 16 MiB (old ISA limit) | by default up to the first 4 GiB; may be smaller if firmware says some device needs it |
| `ZONE_DMA32` | memory reachable with 32-bit addresses | 16 MiB to 4 GiB | the rest of the first 4 GiB, when `ZONE_DMA` is smaller |
| `ZONE_NORMAL` | everything the kernel can use freely | above 4 GiB | above that |
| `ZONE_MOVABLE` | only pages that can be moved | optional | optional |
| `ZONE_DEVICE` | memory of a device, such as persistent memory or GPU memory | with `CONFIG_ZONE_DEVICE` | same |
| `ZONE_HIGHMEM` | memory not permanently mapped by the kernel | never | never |

`ZONE_DMA` and `ZONE_DMA32` are chosen in `CONFIG_ZONE_DMA` and `CONFIG_ZONE_DMA32` (`mm/Kconfig`); the code that sets their limits is `arch/x86/mm/init.c` (the 16 MiB and 4 GiB constants live in `arch/x86/include/asm/dma.h`) and `arch/arm64/mm/init.c`.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="Physical memory on x86-64 drawn as a bar from address 0 up to the top of RAM: ZONE_DMA from 0 to 16 MiB, ZONE_DMA32 from 16 MiB to 4 GiB, and ZONE_NORMAL from 4 GiB up. The widths are not to scale. ZONE_MOVABLE, if configured, takes a slice off the top of the last zone.">
    <defs><marker id="zn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="30" width="110" height="50" rx="8" /><text x="56" y="55">DMA</text></g>
    <g class="node node--proc"><rect x="113" y="30" width="250" height="50" rx="8" /><text x="238" y="55">DMA32</text></g>
    <g class="node node--call"><rect x="365" y="30" width="250" height="50" rx="8" /><text x="490" y="55">Normal</text></g>
    <g class="node node--ok"><rect x="617" y="30" width="122" height="50" rx="8" /><text x="678" y="55">Movable</text></g>
    <text class="edge-label" x="14" y="108">0</text>
    <text class="edge-label" x="113" y="108">16 MiB</text>
    <text class="edge-label" x="363" y="108">4 GiB</text>
    <text class="edge-label" x="617" y="108">size depends on boot options</text>
    <text class="edge-label" x="370" y="140">widths not to scale; most of a server's RAM is in Normal</text>
  </svg>
  <figcaption>Physical address space on x86-64, low addresses on the left</figcaption>
</figure>

**Why zones are only logical.** A zone is a range of page frames plus bookkeeping, not a different kind of RAM. The kernel can use a page from any zone. The zones exist so that a request such as "memory a 32-bit device can reach" finds its pool.

Zones and the allocator work together: an allocation asks for the highest zone it can live in, and the allocator walks **downwards** from there (Normal, then DMA32, then DMA). Never upwards: a DMA32 request can't be given Normal memory. That is why the kernel keeps a small reserve in the low zones, `lowmem_reserve`, so normal allocations don't eat the pool that DMA needs.

**ZONE_MOVABLE** holds only pages the kernel can migrate (user pages, page cache). Memory in it can be emptied and unplugged, and big pages can be assembled from it. You create it with boot options such as `kernelcore=` or through memory hotplug.

> **Note:** the book spends pages on `ZONE_HIGHMEM`, which exists for 32-bit machines with more RAM than the kernel can map at once. On a 64-bit kernel it does not exist: all RAM is directly mapped. `ZONE_MOVABLE` and `ZONE_DEVICE` are the newer additions.

## Watermarks

Each zone has three thresholds of free pages, `WMARK_MIN`, `WMARK_LOW` and `WMARK_HIGH`, set from `vm.min_free_kbytes` and `vm.watermark_scale_factor`. They drive reclaim:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="Free pages in a zone fall from the high mark through the low mark to the min mark. Below the low mark the kswapd thread wakes and reclaims in the background. Below the min mark an allocation must reclaim by itself, in direct reclaim. Once free pages are back above the high mark, kswapd sleeps.">
    <defs><marker id="zn2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="1" y="20" width="230" height="50" rx="8" /><text x="116" y="45">above high: idle</text></g>
    <g class="node node--proc"><rect x="251" y="20" width="230" height="50" rx="8" /><text x="366" y="45">below low: kswapd runs</text></g>
    <g class="node node--call"><rect x="501" y="20" width="238" height="50" rx="8" /><text x="620" y="45">below min: direct reclaim</text></g>
    <text class="edge-label" x="241" y="100">low</text>
    <text class="edge-label" x="491" y="100">min</text>
    <path class="edge" d="M720 130H20" marker-end="url(#zn2-head)" />
    <text class="edge-label" x="370" y="144">free pages shrinking</text>
  </svg>
  <figcaption>The more free pages fall, the harder the kernel works to win them back</figcaption>
</figure>

Between low and high, a background thread, `kswapd`, frees pages so the allocating task never waits. Below min, the allocating task has to reclaim for itself, and that is where the stalls you see in latency graphs start. [Memory tuning]({{ site.baseurl }}{% link _perf/07-10-memory-tuning.md %}) covers these tunables from the operator's side.

## Try it

One node with four zones on this arm64 VM, the last one (`Movable`) empty. An x86-64 box of the same size would show `DMA`, `DMA32`, `Normal` and `Movable` too:

```
$ grep -E '^Node|min |low |high ' /proc/zoneinfo | head -8
Node 0, zone      DMA
        min      1777
        low      2340
        high     2903
Node 0, zone    DMA32
        min      0
        low      0
```

An empty zone has zero watermarks. On a real NUMA machine:

```
$ numactl -H
available: 2 nodes (0-1)
node 0 cpus: 0 1 2 3 4 5 6 7
node 0 size: 31937 MB
node 1 cpus: 8 9 10 11 12 13 14 15
node 1 size: 32245 MB
```

On a machine with one node `numactl -H` prints one node; where the `numactl` package is missing, `ls /sys/devices/system/node/` lists the nodes.

> **Key idea:** memory is grouped by node (closeness to CPUs) and then by zone (what addresses it can serve). Allocations name the zones they can use, the allocator falls back downwards, and per-zone watermarks decide when `kswapd` and direct reclaim take pages back.
