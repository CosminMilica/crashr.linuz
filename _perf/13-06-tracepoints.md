---
title: "Tracepoints"
order: 6
level: perf
summary: "Find kernel tracepoints, read their arguments, then count, record, filter and print them with perf."
topics: ["tracepoints", "--filter", "tracefs", "perf script"]
takeaways:
  - "Tracepoints are named `group:event`; read their fields in the `format` file under `/sys/kernel/tracing/events/`."
  - "Count first with `perf stat -e block:block_rq_issue -a -- sleep 10`, record next, print with `perf script`."
  - "`--filter` runs in the kernel, so non-matching events never reach `perf.data`."
  - "`-g` shows why an event happened; cap depth with `/max-stack=5/` on the event."
  - "Scheduler, syscall and memory tracepoints can fire millions of times a second, so count or summarize them instead."
---

## Finding tracepoints

Tracepoints are the kernel's built-in, stable hooks (see [Event sources]({{ site.baseurl }}{% link _perf/04-04-event-sources.md %})). perf names them `group:event`:

```
# perf list tracepoint | wc -l
2241
# perf list 'block:*'
  block:block_bio_complete                           [Tracepoint event]
  block:block_bio_queue                              [Tracepoint event]
  block:block_rq_complete                            [Tracepoint event]
  block:block_rq_insert                              [Tracepoint event]
  block:block_rq_issue                               [Tracepoint event]
[...]
```

| Group | Covers |
|---|---|
| `sched:` | context switches, wakeups, migrations, process exec and exit |
| `syscalls:`, `raw_syscalls:` | every system call, per type or all together |
| `block:` | disk I/O requests: insert, issue, complete |
| `irq:`, `timer:` | interrupts, softirqs and timers |
| `net:`, `tcp:`, `sock:` | packets, TCP retransmits and resets, socket state changes |
| `ext4:`, `xfs:` | file system internals |
| `kmem:`, `vmscan:` | allocations and page reclaim |

## Arguments

Each tracepoint has named fields. Read them from its `format` file in tracefs:

```
# cat /sys/kernel/tracing/events/block/block_rq_issue/format
name: block_rq_issue
ID: 1394
format:
[...]
	field:dev_t dev;	offset:8;	size:4;	signed:0;
	field:sector_t sector;	offset:16;	size:8;	signed:0;
	field:unsigned int nr_sector;	offset:24;	size:4;	signed:0;
	field:unsigned int bytes;	offset:28;	size:4;	signed:0;
	field:char rwbs[8];	offset:32;	size:8;	signed:0;
	field:char comm[16];	offset:40;	size:16;	signed:0;
[...]
```

Tracefs is mounted at `/sys/kernel/tracing`; the older path `/sys/kernel/debug/tracing` still works on most systems.

## Count, record, print

| Step | Command |
|---|---|
| how often does it fire? | `perf stat -e block:block_rq_issue -a -- sleep 10` |
| record every event | `perf record -e block:block_rq_issue -a -- sleep 10` |
| print them | `perf script` |
| watch live, no file | `perf trace -e block:block_rq_issue` |

```
# perf record -e block:block_rq_issue -a -- sleep 10
[ perf record: Captured and wrote 1.412 MB perf.data (3208 samples) ]
# perf script
        postgres  4120 [006] 81652.112903: block:block_rq_issue: 259,0 W 131072 () 41877504 + 256 [postgres]
    kworker/6:1H   211 [006] 81652.113114: block:block_rq_issue: 259,0 WS 4096 () 9437216 + 8 [kworker/6:1H]
 jbd2/nvme0n1p2-   498 [002] 81652.114820: block:block_rq_issue: 259,0 WFS 8192 () 2105384 + 16 [jbd2/nvme0n1p2-]
[...]
```

Each line: process, PID, CPU, timestamp, event, then the tracepoint's own fields (device `259,0`, `W` for write, size in bytes, sector, number of sectors).

## Filters and stacks

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>-e block:block_rq_issue </code><small>event</small></span>
    <span class="part part--2"><code>--filter 'bytes &gt; 65536' </code><small>filter in the kernel</small></span>
    <span class="part part--3"><code>-a  </code><small>all CPUs</small></span>
    <span class="part part--4"><code>  -g  </code><small>stacks</small></span>
    <span class="part part--plain"><code>-- sleep 10</code><small>duration</small></span>
  </div>
  <figcaption>perf record with these options records large disk I/O, with stacks, for 10 seconds</figcaption>
</figure>

A **filter** runs in the kernel, so events that don't match never reach `perf.data`. It applies to the `-e` right before it and uses the field names from the format file:

| Filter | Keeps |
|---|---|
| `'bytes > 65536'` | I/O larger than 64 KB |
| `'comm == "postgres"'` | events from one process name |
| `'comm ~ "kworker*"'` | names matching a glob |
| `'prev_state == 0'` | on `sched:sched_switch`: involuntary switches only |
| `'nr_sector > 8 && rwbs ~ "*W*"'` | combine with `&&` and <code>&#124;&#124;</code> |

`-g` adds a kernel and user stack to each event, which shows *why* the event happened (which code issued the I/O). Cap the stack depth to save space with `-e 'sched:sched_switch/max-stack=5/'`.

> **Note:** perf writes every tracepoint event to `perf.data` and processes it in user space. That's fine for thousands of events per second, but scheduler, syscall and memory tracepoints can fire millions of times. For those, count with `perf stat`, record for a second, or summarize in the kernel with [BPF tools]({{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %}).

> **Key idea:** find the tracepoint with `perf list`, read its fields in the `format` file, check its rate with `perf stat`, then record it with `--filter` and `-g` and print it with `perf script`.
