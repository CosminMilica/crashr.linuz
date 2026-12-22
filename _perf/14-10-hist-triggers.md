---
title: "In-kernel histograms"
order: 10
level: ftrace
summary: "Hist triggers count and sum events by any key inside the kernel; synthetic events join two events to build latency histograms."
topics: ["hist triggers", "synthetic events", "common_stacktrace", "sqlhist"]
takeaways:
  - "A hist trigger keeps a kernel hash table per event: create it with `echo 'hist:keys=...' > .../trigger`, read `hist`."
  - "Remove it by writing the same text with a leading `!`; if `Dropped` is above zero, add `:size=8192`."
  - "Modifiers shape keys: `.execname`, `.syscall`, `.sym`, and `.log2` for power-of-two buckets of sizes or latencies."
  - "`keys=common_stacktrace` counts distinct kernel stacks, showing why an event happens."
  - "Synthetic events subtract a saved timestamp between two events to histogram latency; `trace-cmd sqlhist` writes them from SQL."
---

## Count in the kernel

Printing every event and summarizing it in user space gets expensive at high rates. A **hist trigger** (Linux 4.7+) attaches a hash table to a trace event: each time the event fires, the kernel updates a counter for its key. You only read the finished table.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 84" role="img" aria-label="A trace event fires, its hist trigger picks the key fields, the kernel updates a hash table of key to counts and sums, and you read the summary from the event's hist file.">
    <defs><marker id="ht-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M175 30H194" marker-end="url(#ht-head)" />
    <path class="edge" d="M369 30H388" marker-end="url(#ht-head)" />
    <path class="edge" d="M563 30H582" marker-end="url(#ht-head)" />
    <g class="node node--call"><rect x="1" y="10" width="172" height="40" rx="8" /><text x="87" y="30">event fires</text></g>
    <g class="node node--call"><rect x="196" y="10" width="172" height="40" rx="8" /><text x="282" y="30">trigger</text></g>
    <g class="node node--call"><rect x="390" y="10" width="172" height="40" rx="8" /><text x="476" y="30">hash table</text></g>
    <g class="node node--ok"><rect x="585" y="10" width="174" height="40" rx="8" /><text x="672" y="30">cat hist</text></g>
    <text class="edge-label" x="282" y="74">pick key fields</text>
    <text class="edge-label" x="476" y="74">key → count, sums</text>
    <text class="edge-label" x="672" y="74">read the summary</text>
  </svg>
  <figcaption>Only the summary crosses into user space, not every event</figcaption>
</figure>

Every hist trigger follows the same four steps, run in `/sys/kernel/tracing`:

| Step | Command |
|---|---|
| 1. create | `echo 'hist:keys=...' > events/SYS/EVENT/trigger` |
| 2. wait | `sleep 10` |
| 3. read | `cat events/SYS/EVENT/hist` |
| 4. remove | `echo '!hist:keys=...' > events/SYS/EVENT/trigger` (same text, with `!`) |

## The expression

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>hist:</code><small>trigger</small></span>
    <span class="part part--1"><code>keys=common_pid.execname</code><small>group by</small></span>
    <span class="part part--2"><code>:vals=hitcount</code><small>add up</small></span>
    <span class="part part--3"><code>:sort=hitcount.descending</code><small>order</small></span>
    <span class="part part--plain"><code>:size=4096</code><small>table size</small></span>
    <span class="part part--4"><code> if id == 0</code><small>filter</small></span>
  </div>
  <figcaption>Only keys is required; hitcount is always counted</figcaption>
</figure>

Keys and values are **fields** of the event. List them in its `format` file:

```
# cat events/raw_syscalls/sys_enter/format
[...]
        field:int common_pid;   offset:4;       size:4; signed:1;
        field:long id;          offset:8;       size:8; signed:1;
        field:unsigned long args[6];    offset:16;      size:48;        signed:0;
```

**Modifiers** after a field change how it is shown or grouped:

| Modifier | Effect |
|---|---|
| `.execname` | show the process name next to a PID (`common_pid` only) |
| `.syscall` | show the syscall name next to its number |
| `.sym`, `.sym-offset` | show a kernel address as a function name |
| `.hex` | print in hexadecimal |
| `.log2` | group into power-of-two buckets (good for sizes and latencies) |
| `.buckets=N` | group into linear buckets of width N |
| `.usecs` | on `common_timestamp`: microseconds instead of nanoseconds |
| `.descending` | on a sort key: biggest first |

## Common recipes

Which processes make the most system calls:

```
# echo 'hist:keys=common_pid.execname' > events/raw_syscalls/sys_enter/trigger
# sleep 10; cat events/raw_syscalls/sys_enter/hist
[...]
{ common_pid: sshd            [      1388] } hitcount:        412
{ common_pid: postgres        [      2240] } hitcount:       9876
{ common_pid: gzip            [      5131] } hitcount:     184322

Totals:
    Hits: 196870
    Entries: 23
    Dropped: 0
# echo '!hist:keys=common_pid.execname' > events/raw_syscalls/sys_enter/trigger
```

`Entries` is how many keys the table holds. If `Dropped` is above zero the table filled up (default 2,048 entries): add `:size=8192`.

| Goal | Expression |
|---|---|
| which syscalls one PID makes | `hist:keys=id.syscall if common_pid == 5131` on `raw_syscalls/sys_enter` |
| process and syscall together | `hist:keys=common_pid.execname,id.syscall` (two keys) |
| bytes requested per call site | `hist:keys=call_site.sym:vals=bytes_req` on `kmem/kmalloc` |
| I/O sizes per process | `hist:keys=comm,bytes.log2` on `block/block_rq_issue` |
| kernel code paths to an event | `hist:keys=common_stacktrace` |

The last one counts each distinct kernel stack, which shows *why* an event happens:

```
# echo 'hist:keys=common_stacktrace' > events/block/block_rq_issue/trigger
# sleep 10; cat events/block/block_rq_issue/hist
[...]
{ common_stacktrace:
         blk_mq_flush_plug_list+0x1b2/0x6a0
         __blk_flush_plug+0xf8/0x150
         blk_finish_plug+0x2b/0x40
         ext4_do_writepages+0x6f1/0xfa0
         ext4_writepages+0xb2/0x170
         do_writepages+0xd3/0x200
         [...]
} hitcount:        318
```

> **Note:** on kernels before 6.4 the key is called `stacktrace`; newer kernels still accept the old name.

## Synthetic events

A **synthetic event** is an event you define, fired by other events. Its main use is latency: save a timestamp on one event, subtract it on a later event, and histogram the difference. Here, the latency of every system call:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 84" role="img" aria-label="On sys_enter the timestamp is saved as ts0, keyed by PID. On sys_exit for the same PID, latency is now minus ts0, and the match fires the synthetic event syscall_latency with the latency and syscall id. A hist trigger on the synthetic event builds the histogram.">
    <defs><marker id="se-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M175 30H194" marker-end="url(#se-head)" />
    <path class="edge" d="M369 30H388" marker-end="url(#se-head)" />
    <path class="edge" d="M563 30H582" marker-end="url(#se-head)" />
    <g class="node node--call"><rect x="1" y="10" width="172" height="40" rx="8" /><text x="87" y="30">sys_enter</text></g>
    <g class="node node--call"><rect x="196" y="10" width="172" height="40" rx="8" /><text x="282" y="30">sys_exit</text></g>
    <g class="node node--proc"><rect x="390" y="10" width="172" height="40" rx="8" /><text x="476" y="30">syscall_latency</text></g>
    <g class="node node--ok"><rect x="585" y="10" width="174" height="40" rx="8" /><text x="672" y="30">hist</text></g>
    <text class="edge-label" x="87" y="74">ts0 per PID</text>
    <text class="edge-label" x="282" y="74">lat = now − ts0</text>
    <text class="edge-label" x="476" y="74">fires: lat, id</text>
    <text class="edge-label" x="672" y="74">by syscall, lat</text>
  </svg>
  <figcaption>Two real events and a hash table keyed by PID make a third event that carries the latency</figcaption>
</figure>

```
# cd /sys/kernel/tracing
# echo 'syscall_latency u64 lat_us; long id' >> synthetic_events
# echo 'hist:keys=common_pid:ts0=common_timestamp.usecs' >> \
      events/raw_syscalls/sys_enter/trigger
# echo 'hist:keys=common_pid:lat_us=common_timestamp.usecs-$ts0:'\
'onmatch(raw_syscalls.sys_enter).trace(syscall_latency,$lat_us,id)' >> \
      events/raw_syscalls/sys_exit/trigger
# echo 'hist:keys=id.syscall,lat_us.log2:sort=id,lat_us' >> \
      events/synthetic/syscall_latency/trigger
# sleep 10; cat events/synthetic/syscall_latency/hist
[...]
{ id: sys_read          [  0], lat_us: ~ 2^0  } hitcount:      48210
{ id: sys_read          [  0], lat_us: ~ 2^1  } hitcount:       3302
{ id: sys_read          [  0], lat_us: ~ 2^9  } hitcount:         41
{ id: sys_epoll_wait    [232], lat_us: ~ 2^13 } hitcount:        118
```

| Piece | Meaning |
|---|---|
| `syscall_latency u64 lat_us; long id` | define the new event and its fields |
| `ts0=common_timestamp.usecs` | on entry, save the time in variable `ts0`, stored under this PID's key |
| `lat_us=common_timestamp.usecs-$ts0` | on exit, subtract the saved time for the same PID |
| `onmatch(raw_syscalls.sys_enter)` | only when an entry for this key exists |
| `.trace(syscall_latency,$lat_us,id)` | fire the synthetic event with these values (short form: `.syscall_latency($lat_us,id)`) |
| `lat_us.log2` | bucket the latency, or the table fills with one entry per microsecond value |

To clean up, write the same lines with a `!` prefix in **reverse** order, ending with `echo '!syscall_latency u64 lat_us; long id' >> synthetic_events`.

Besides `onmatch()`, `onmax($var)` and `onchange($var)` run an action when a variable hits a new maximum or changes; the action can be `save(fields)` or `snapshot()` (copy the trace buffer at that moment, to see what led to the worst case).

## Let a tool write it

The syntax is hard to remember. `trace-cmd sqlhist` builds hist triggers and synthetic events from SQL, and without `-e` it just prints the `echo` commands, which is a good way to learn them:

```
# trace-cmd sqlhist -e -n wakeup_lat \
    'SELECT end.next_comm AS comm, (end.TIMESTAMP_USECS - start.TIMESTAMP_USECS) AS lat
     FROM sched_waking AS start JOIN sched_switch AS end ON start.pid = end.next_pid'
# echo 'hist:keys=comm,lat.log2' > events/synthetic/wakeup_lat/trigger
```

This measures **wakeup latency**: from a task being woken to it getting a CPU.

> **Key idea:** a hist trigger turns any trace event into a kernel-side table of counts by key, with no BPF and nothing to install. Synthetic events add variables and arithmetic between two events, which is enough to build latency histograms from the shell.
