---
title: "Tracing memory"
order: 9
level: memory
summary: "Find out why memory is used: perf page fault profiles and flame graphs, drsnoop for direct reclaim, wss for the working set, bpftrace one-liners and other tools."
topics: ["perf", "page faults", "drsnoop", "bpftrace"]
takeaways:
  - "Trace the cheapest event that answers the question; a plain CPU profile often shows allocation-heavy paths already."
  - "Page fault flame graphs (`perf record -e page-faults -a -g`) show why RSS grows; each frame width is pages times 4 KB."
  - "`drsnoop` shows which process waited in direct reclaim and for how long (`LAT(ms)`), at negligible overhead."
  - "`wss` estimates the working set by clearing referenced bits and counting what is touched again; try it in a lab first."
  - "Tracing `malloc()` with uprobes can slow a target two times or more, so do it only briefly."
---

## Pick the cheapest event

Memory can be traced at several layers. The higher you go, the more events, and the more tracing costs:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 270" role="img" aria-label="From the application down: malloc and free calls happen up to millions of times per second and cost the most to trace. brk and mmap system calls are rarer, page faults happen once per new resident page, kernel kmem allocations are frequent, and reclaim and OOM events are rare and cheap to trace.">
    <g class="node node--call"><rect x="1" y="10" width="250" height="40" rx="8" /><text x="126" y="30">malloc(), free()</text></g>
    <g class="node node--proc"><rect x="1" y="62" width="250" height="40" rx="8" /><text x="126" y="82">brk(), mmap()</text></g>
    <g class="node node--proc"><rect x="1" y="114" width="250" height="40" rx="8" /><text x="126" y="134">page faults</text></g>
    <g class="node node--muted"><rect x="1" y="166" width="250" height="40" rx="8" /><text x="126" y="186">kmem allocations</text></g>
    <g class="node node--ok"><rect x="1" y="218" width="250" height="40" rx="8" /><text x="126" y="238">reclaim, OOM</text></g>
    <text class="edge-label" x="505" y="34">uprobes, up to millions/s: costly</text>
    <text class="edge-label" x="505" y="86">syscall tracepoints: heap growth</text>
    <text class="edge-label" x="505" y="138">software event: RSS growth</text>
    <text class="edge-label" x="505" y="190">kmem tracepoints: kernel memory</text>
    <text class="edge-label" x="505" y="242">vmscan tracepoints: rare, cheap</text>
  </svg>
  <figcaption>Page faults are often the best trade-off: they show why RSS grows at a fraction of malloc's rate</figcaption>
</figure>

An even cheaper first step is a normal CPU profile: allocation-heavy code paths show up in it too.

## perf one-liners

`perf` was introduced in the CPUs section. For memory:

| Command | What it does |
|---|---|
| `perf record -e page-faults -a -g` | sample page faults (RSS growth) with stacks, system-wide, until `Ctrl-C` |
| `perf record -e page-faults -c 1 -p PID -g -- sleep 60` | record **every** page fault of one process for 60 s |
| `perf record -e syscalls:sys_enter_brk -a -g` | heap growth through `brk()` |
| `perf record -e migrate:mm_migrate_pages -a` | page migrations between NUMA nodes |
| `perf stat -e 'kmem:*' -a -I 1000` | count kernel allocation events every second |
| `perf stat -e 'vmscan:*' -a -I 1000` | count reclaim events every second |
| `perf stat -e 'compaction:*' -a -I 1000` | count memory compaction events |
| `perf record -e vmscan:mm_vmscan_wakeup_kswapd -a -g` | who wakes kswapd |
| `perf mem record -- cmd` then `perf mem report` | sample memory loads and stores with their latency and source (L1, LLC, local or remote DRAM). Needs Intel PEBS or AMD IBS, so rarely works in VMs |

Summarize what you recorded with `perf report`, or dump it with `perf script --header`.

## Page fault flame graphs

Page faults happen when a process first touches memory, so their stack traces explain **why RSS grows**. A full dump is hundreds of thousands of lines; a flame graph shows it at a glance:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 60" role="img" aria-label="perf record samples page faults into perf.data, perf script prints the stacks, stackcollapse-perf.pl folds them, and flamegraph.pl draws the SVG.">
    <defs><marker id="tm-fg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 30H183" marker-end="url(#tm-fg-head)" />
    <path class="edge" d="M345 30H367" marker-end="url(#tm-fg-head)" />
    <path class="edge" d="M551 30H573" marker-end="url(#tm-fg-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="158" height="40" rx="8" /><text x="80" y="30">perf record</text></g>
    <g class="node node--proc"><rect x="185" y="10" width="158" height="40" rx="8" /><text x="264" y="30">perf script</text></g>
    <g class="node node--muted"><rect x="369" y="10" width="180" height="40" rx="8" /><text x="459" y="30">stackcollapse</text></g>
    <g class="node node--ok"><rect x="575" y="10" width="184" height="40" rx="8" /><text x="667" y="30">flamegraph.pl</text></g>
  </svg>
  <figcaption>The same pipeline as a CPU flame graph, counting pages instead of samples</figcaption>
</figure>

```
# perf record -e page-faults -a -g -- sleep 60
# perf script --header > out.stacks
$ git clone https://github.com/brendangregg/FlameGraph; cd FlameGraph
$ ./stackcollapse-perf.pl < ../out.stacks | ./flamegraph.pl --hash \
    --bgcolor=green --count=pages --title="Page Fault Flame Graph" > out.svg
```

The width of each frame is the number of pages it faulted in: multiply by 4 KB for memory growth. The green background is a convention that says "memory, not CPU". Use `-p PID` instead of `-a` to focus on one process; system-wide profiles also catch short-lived processes.

## drsnoop

`drsnoop` (BCC) traces **direct reclaim**: which process had to free memory itself, and how long it waited.

```
# drsnoop-bpfcc -T
TIME(s)       COMM           PID     LAT(ms) PAGES
0.000000000   java           4120       2.41    64
0.003188000   java           4120       4.97    64
0.019204000   nginx          1871       1.12    32
0.022735000   java           4120       6.30    64
```

`LAT(ms)` is the time stalled in reclaim. Multiply by the rate and you have the application's cost of a memory shortage. It traces the `vmscan:mm_vmscan_direct_reclaim_begin` and `_end` tracepoints, which fire rarely, so the overhead is negligible. `-p PID` limits it to one process. On Fedora and RHEL BCC tools live in `/usr/share/bcc/tools/` without the `-bpfcc` suffix.

## wss

`wss` (from the `brendangregg/wss` repository on GitHub, not packaged) estimates a process's **working set size**: it clears the "referenced" bit of every page, waits, then counts the pages touched again.

```
# ./wss.pl $(pgrep -n postgres) 1
Watching PID 2231 page references grow, output every 1 seconds...
Est(s)     RSS(MB)    PSS(MB)    Ref(MB)
1.012      1056.62     402.18      61.40
2.031      1056.62     402.18      74.92
3.051      1056.62     402.18      83.11
```

Here a process with 1 GB resident touches only about 80 MB in three seconds. The resolution is one page.

> **Note:** `wss` uses `/proc/PID/clear_refs` and `/proc/PID/smaps`. While the kernel walks the page tables the application can slow down (around 10%), for over a second on a 100 GB process. Resetting the referenced bits can also mislead reclaim. Try it in a lab first.

The kernel now has a built-in alternative: **DAMON** (data access monitoring, kernel 5.15 and later), driven by the `damo` user-space tool, samples memory access patterns with bounded overhead.

## bpftrace

bpftrace programs aggregate in the kernel and only send summaries to user space. One-liners for memory:

{% raw %}
```
# Sum malloc() request bytes by user stack and process (high overhead)
bpftrace -e 'uprobe:/lib/x86_64-linux-gnu/libc.so.6:malloc { @[ustack, comm] = sum(arg0); }'

# Histogram of malloc() sizes by user stack for PID 2231 (high overhead)
bpftrace -e 'uprobe:/lib/x86_64-linux-gnu/libc.so.6:malloc /pid == 2231/ { @[ustack] = hist(arg0); }'

# Kernel kmem cache allocation bytes by kernel stack
bpftrace -e 't:kmem:kmem_cache_alloc { @bytes[kstack] = sum(args->bytes_alloc); }'

# Heap growth (brk) by code path
bpftrace -e 't:syscalls:sys_enter_brk { @[ustack, comm] = count(); }'

# Page faults by process
bpftrace -e 'software:page-faults:1 { @[comm, pid] = count(); }'

# User page faults by user stack (x86)
bpftrace -e 't:exceptions:page_fault_user { @[ustack, comm] = count(); }'

# Reclaim operations by tracepoint
bpftrace -e 't:vmscan:* { @[probe] = count(); }'

# NUMA page migrations
bpftrace -e 't:migrate:mm_migrate_pages { @ = count(); }'

# Compaction events, with a timestamp
bpftrace -e 't:compaction:mm_compaction_begin { time(); }'
```
{% endraw %}

The libc path above is Ubuntu's and Debian's; on Fedora and RHEL it is `/usr/lib64/libc.so.6`.

### Allocation flame graphs

Sum the bytes per stack instead of building histograms, save the output, and fold it into a flame graph:

{% raw %}
```
# bpftrace -e 'u:/lib/x86_64-linux-gnu/libc.so.6:malloc /pid == 2231/ { @[ustack] = sum(arg0); }' > out.stacks
$ ./stackcollapse-bpftrace.pl < out.stacks | ./flamegraph.pl --hash \
    --bgcolor=green --count=bytes --title="malloc() Bytes Flame Graph" > out.svg
```
{% endraw %}

For a page fault flame graph, collect `t:exceptions:page_fault_user { @[ustack, comm] = count(); }` the same way.

> **Note:** `malloc()` can run millions of times per second. Each uprobe costs little, but at that rate tracing can make the target two or more times slower. Prefer page faults or a CPU profile, and trace `malloc()` only briefly.

### Finding more events

```
# bpftrace -l 't:kmem:*'
tracepoint:kmem:kfree
tracepoint:kmem:kmalloc
tracepoint:kmem:kmem_cache_alloc
tracepoint:kmem:kmem_cache_free
tracepoint:kmem:mm_page_alloc
tracepoint:kmem:mm_page_free
[...]
# bpftrace -l 't:*:mm_*'                          # all memory-management tracepoints
# bpftrace -l 'usdt:/lib/x86_64-linux-gnu/libc.so.6:*'   # libc's static probes (malloc arenas, tunables)
# bpftrace -lv 't:kmem:kmalloc'                   # a tracepoint's arguments
```

When tracepoints and USDT probes don't cover it, fall back to kprobes and uprobes. bpftrace also has `watchpoint` probes, which fire when a given address is read, written or executed.

## Other tools

From BCC, the bpftrace tools and the *BPF Performance Tools* book repository:

| Tool | Shows |
|---|---|
| `oomkill` | details of each OOM kill, including the load at the time |
| `memleak` | allocations not freed, with their stacks |
| `mmapsnoop` | `mmap()` calls system-wide |
| `brkstack` | `brk()` calls with user stacks |
| `shmsnoop` | shared memory calls |
| `faults`, `ffaults` | page faults by stack, by file name |
| `vmscan` | time spent in reclaim and shrinkers |
| `swapin` | swap-ins by process |
| `hfaults` | huge page faults by process |
| `cachestat` | page cache hits and misses |

And some classics:

| Tool or file | Shows |
|---|---|
| `dmesg`, `journalctl -k` | OOM killer messages |
| `dmidecode -t memory` | each DIMM's size, type and speed. Bare metal only |
| `valgrind` | exact leak and usage analysis, 20 to 30 times slower |
| `iostat` | I/O on a swap device |
| `/proc/zoneinfo` | per-zone counters and watermarks |
| `/proc/buddyinfo`, `/proc/pagetypeinfo` | free blocks by size and type: fragmentation |
| `/sys/devices/system/node/node*/numastat` | NUMA counters per node |
| `echo m > /proc/sysrq-trigger` | dumps memory state to the kernel log; also works from the SysRq key on a hung console |

```
# dmidecode -t memory
[...]
Memory Device
        Total Width: 80 bits
        Data Width: 64 bits
        Size: 32 GB
        Form Factor: DIMM
        Locator: DIMM_A1
        Bank Locator: P0_Node0_Channel0_Dimm0
        Type: DDR5
        Type Detail: Synchronous Registered (Buffered)
        Speed: 4800 MT/s
        Configured Memory Speed: 4800 MT/s
[...]
```

The total width above the data width means ECC memory. Compare `Speed` with `Configured Memory Speed`: a lower configured speed is lost bandwidth.

Language runtimes (the JVM, Go, Python) have their own heap tools too; they see objects the kernel can't.

> **Key idea:** trace the cheapest event that answers the question: page faults for RSS growth, `drsnoop` for reclaim stalls, `malloc()` only briefly. Flame graphs turn thousands of stacks into one picture.
