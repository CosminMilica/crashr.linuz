---
title: "Reclaiming memory"
order: 5
level: memory
summary: "How Linux frees memory when it runs low: free lists and the buddy allocator, page cache reclaim, kswapd and watermarks, direct reclaim, shrinkers and the OOM killer."
topics: ["kswapd", "direct reclaim", "OOM killer", "swappiness"]
takeaways:
  - "Free pages sit on buddy-allocator lists by order; `/proc/buddyinfo` with few large blocks means fragmentation."
  - "Under pressure the kernel drops page cache, swaps anonymous pages, shrinks kernel caches, and last of all kills."
  - "`vm.swappiness` balances file against anonymous reclaim: 0 avoids swapping, 60 is the default."
  - "kswapd reclaims in the background below the low watermark; at min, your thread does direct reclaim and waits."
  - "The OOM killer favors the biggest memory user, adjusted by `oom_score_adj`; the kernel log records each kill."
---

## The layers

Memory flows through layers of allocators. Each one takes big pieces from the layer below and hands out smaller ones:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">User-space allocators</span><span class="stack-mode">per process</span></div>
    <ul><li>malloc() / free()</li><li>glibc, jemalloc, tcmalloc</li><li>their own free lists</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Kernel object allocator</span><span class="stack-mode">kernel</span></div>
    <ul><li>kmalloc()</li><li>slab caches (SLUB)</li><li>dentries, inodes, task_struct</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Page allocator</span><span class="stack-mode">kernel</span></div>
    <ul><li>buddy free lists</li><li>per node, per zone</li><li>per-CPU lists for single pages</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Main memory</span></div>
    <ul><li>NUMA node 0</li><li>NUMA node 1</li></ul>
  </div>
  <figcaption>Pages come from the bottom; every layer above keeps a cache of its own</figcaption>
</figure>

## Free lists and the buddy allocator

The kernel keeps unused pages on **free lists**, ready to hand out at once. Linux organizes them with the **buddy allocator**: blocks of 2<sup>n</sup> pages (order 0 = 4 KB up to order 10 = 4 MB), where two free neighbors ("buddies") merge into a block of the next size. The lists are split by:

| Level | What it is |
|---|---|
| **node** | one bank of memory on a NUMA system. Allocating from the local node keeps memory close |
| **zone** | a range with a purpose: `DMA`, `DMA32` for old devices, `Normal`, `Movable` |
| **migrate type** | unmovable, movable or reclaimable pages, kept apart to limit fragmentation |
| **order** | the block size, a power of two pages |

Single pages, the most common request, come from small per-CPU lists to avoid lock contention. `/proc/buddyinfo` shows the free blocks of each order:

```
$ cat /proc/buddyinfo
Node 0, zone      DMA      0      0      0      0      0      0      0      0      1      1      2
Node 0, zone    DMA32   1310   1201    988    842    602    410    251    140     71     36    118
Node 0, zone   Normal  48211  30544  18320   9921   4407   1710    602    183     41      8      0
```

Plenty of small blocks and almost no large ones means memory is **fragmented**: huge page allocations will need compaction.

## The order of reclaim

As available memory drops, the kernel frees memory in roughly this order:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 316" role="img" aria-label="Allocations first take pages from the free lists. When those run low the kernel drops or writes back page cache pages, then pages anonymous memory out to swap, then asks kernel caches to shrink, and as a last resort the OOM killer kills a process.">
    <defs><marker id="reclaim-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 50V72" marker-end="url(#reclaim-head)" />
    <path class="edge" d="M150 114V136" marker-end="url(#reclaim-head)" />
    <path class="edge" d="M150 178V200" marker-end="url(#reclaim-head)" />
    <path class="edge" d="M150 242V264" marker-end="url(#reclaim-head)" />
    <g class="node node--ok"><rect x="20" y="10" width="260" height="40" rx="8" /><text x="150" y="30">free lists</text></g>
    <g class="node node--proc"><rect x="20" y="74" width="260" height="40" rx="8" /><text x="150" y="94">page cache</text></g>
    <g class="node node--proc"><rect x="20" y="138" width="260" height="40" rx="8" /><text x="150" y="158">swap out (kswapd)</text></g>
    <g class="node node--muted"><rect x="20" y="202" width="260" height="40" rx="8" /><text x="150" y="222">shrink kernel caches</text></g>
    <g class="node node--call"><rect x="20" y="266" width="260" height="40" rx="8" /><text x="150" y="286">OOM killer</text></g>
    <text class="edge-label" x="500" y="34">pages ready to hand out</text>
    <text class="edge-label" x="500" y="98">drop clean pages, write back dirty ones</text>
    <text class="edge-label" x="500" y="162">anonymous pages to swap, if any</text>
    <text class="edge-label" x="500" y="226">slab caches give memory back</text>
    <text class="edge-label" x="500" y="290">kill one process, free all its memory</text>
  </svg>
  <figcaption>Further down means less free memory and a higher cost to the system</figcaption>
</figure>

In practice the middle steps run together: one reclaim pass takes from the page cache, from anonymous memory and from kernel caches. **`vm.swappiness`** sets the balance between file pages and anonymous pages:

| `vm.swappiness` | Effect |
|---|---|
| `0` | avoid swapping; reclaim the page cache first, swap only when there is no other way |
| `60` (default) | balanced |
| `100` | treat file and anonymous pages as equally costly to reclaim |
| up to `200` (since kernel 5.8) | prefer swapping. For fast swap such as zram |

### With or without swap

| | With swap | Without swap |
|---|---|---|
| memory leak | slows down as it swaps: time to notice and debug live | runs at full speed, then gets OOM killed, maybe hours later |
| limit on memory | RAM + swap | RAM; the OOM killer arrives sooner |
| fits | general-purpose servers, desktops | fleets behind load balancers, where a killed instance is replaced and a slow one would hurt |

The same machinery runs inside each memory cgroup. A container can swap or be OOM killed at its own limit while the host still has plenty of free memory (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})).

## Shrinkers

Kernel slab caches (dentries, inodes, network buffers) keep freed objects for reuse. Under pressure the kernel calls **shrinkers**, functions that subsystems and modules register to give that memory back. The older name is **reaping**. `vm.vfs_cache_pressure` (default 100) sets how hard the dentry and inode caches are squeezed.

## kswapd and the watermarks

**kswapd** is the kernel's page-out thread, one per NUMA node. Three **watermarks** per zone decide when it works:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 140" role="img" aria-label="Free memory from low to high. Below the min watermark, allocating threads must do direct reclaim. Between min and low, kswapd is awake and reclaiming. Between low and high, kswapd keeps reclaiming if it was woken, until free memory passes high. Above high, kswapd sleeps.">
    <defs><marker id="reclaim-wm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M178 8V72M370 8V72M562 8V72" />
    <text class="edge-label" x="178" y="88">min</text>
    <text class="edge-label" x="370" y="88">low</text>
    <text class="edge-label" x="562" y="88">high</text>
    <g class="node node--call"><rect x="1" y="20" width="174" height="44" rx="8" /><text x="88" y="42">direct reclaim</text></g>
    <g class="node node--proc"><rect x="182" y="20" width="184" height="44" rx="8" /><text x="274" y="42">kswapd awake</text></g>
    <g class="node node--muted"><rect x="374" y="20" width="184" height="44" rx="8" /><text x="466" y="42">kswapd to high</text></g>
    <g class="node node--ok"><rect x="566" y="20" width="193" height="44" rx="8" /><text x="662" y="42">kswapd sleeps</text></g>
    <path class="edge" d="M740 128H20" marker-end="url(#reclaim-wm-head)" />
    <text class="edge-label" x="380" y="118">less free memory</text>
  </svg>
  <figcaption>kswapd wakes below low and stops above high; the gap stops it from flapping</figcaption>
</figure>

| Step | What happens |
|---|---|
| free memory drops below **low** | kswapd wakes and reclaims in the background |
| it climbs back above **high** | kswapd goes back to sleep |
| allocations outrun kswapd and free memory reaches **min** | the allocating thread reclaims pages itself: **direct reclaim**. It blocks until it has memory, so the application sees the latency directly |

`/proc/zoneinfo` shows the three values per zone, in pages. `vm.min_free_kbytes` sets min; `vm.watermark_scale_factor` sets the gap between the marks (see [Memory tuning]({{ site.baseurl }}{% link _perf/07-10-memory-tuning.md %})). Direct reclaim shows up as `pgscand/s` in `sar -B`, in `drsnoop` and in PSI.

## Page scanning

Reclaim **scans** lists of pages to find ones it can free, ordered by how recently they were used (**LRU** lists). Each kind of memory has two:

| List | Holds |
|---|---|
| **inactive** (anon and file) | pages not used lately: scanned first, freed if clean and unlocked |
| **active** (anon and file) | pages in use. Pages that aren't touched again move down to inactive |

A page can be skipped while scanning if it is locked, dirty or under writeback. Scanning only happens under pressure; short bursts are normal, continuous scanning is a sign of a memory shortage.

> **Note:** since kernel 6.1, Linux also has the **multi-generational LRU** (MGLRU): several generations instead of two lists, which finds cold pages with less CPU. Many distributions turn it on by default. Check `/sys/kernel/mm/lru_gen/enabled`: a non-zero value means it is in use.

## The OOM killer

When reclaim fails, the **OOM killer** picks a victim and kills it. It favors the process using the most memory (RSS, swap and page tables), adjusted by `/proc/PID/oom_score_adj` (from -1000, never, to 1000, first in line). `/proc/PID/oom_score` shows the result. The kernel log records every kill:

```
# journalctl -k | grep -i 'killed process'
Dec 21 03:12:44 db1 kernel: Out of memory: Killed process 4120 (java) total-vm:12582912kB, anon-rss:7340032kB, file-rss:2048kB, shmem-rss:0kB, UID:1000 pgtables:15360kB oom_score_adj:0
```

A kill inside a cgroup at its limit reads `Memory cgroup out of memory: Killed process ...`. Many systems now also run a user-space OOM daemon that acts earlier, using PSI: **systemd-oomd** is on by default on Fedora and on Ubuntu desktops, and **earlyoom** is a common alternative.

> **Key idea:** under pressure Linux reclaims the page cache, swaps anonymous pages, shrinks kernel caches, and finally kills. kswapd does it in the background; when it falls behind, applications reclaim memory themselves and wait.
