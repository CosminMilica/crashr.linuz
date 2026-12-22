---
title: "uprobe events"
order: 7
level: ftrace
summary: "Creating uprobe events through tracefs: probe a function in a user-space binary by file offset, read its arguments and return value, and count hits."
topics: ["uprobe_events", "readelf", "uprobe_profile", "file offset"]
takeaways:
  - "A uprobe is addressed by binary path plus file offset, not by function name: `p:bashread /bin/bash:0xd4f30`."
  - "Find the address with `readelf -s`; it equals the file offset only if the code segment loads at the same offset."
  - "A wrong offset inside an instruction corrupts the code and can crash every process using that file."
  - "Each hit is a trap of about 1 to 2 µs, fine for `readline()` but not for `malloc()` on a busy server."
  - "`r:` probes with `+0($retval):string` print returned text; `uprobe_profile` counts hits."
---

## kprobes for user space

A **uprobe** is a dynamic probe on an instruction in a user-space binary or library (see [Event sources]({{ site.baseurl }}{% link _perf/04-04-event-sources.md %})). Through tracefs it becomes a **uprobe event** under `events/uprobes/`, with the same `enable`, `filter`, `format` and `trigger` files as tracepoints and kprobes. The control file is `uprobe_events`, and the syntax comes from `Documentation/trace/uprobetracer.rst`:

```
p[:[GRP/][EVENT]] PATH:OFFSET [FETCHARGS]          probe
r[:[GRP/][EVENT]] PATH:OFFSET [FETCHARGS]          return probe (uretprobe)
p[:[GRP/][EVENT]] PATH:OFFSET%return [FETCHARGS]   return probe, newer form
-:[GRP/][EVENT]                                    delete
```

The big difference from kprobes: the kernel has no symbol table for your programs, so you can't write a function name. You give a **path** and a **file offset**, and finding the offset is your job.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>p</code><small>type</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--1"><code>bashread</code><small>event</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>/bin/bash</code><small>binary</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>0xd4f30</code><small>file offset</small></span>
  </div>
  <figcaption>The offset is where the function's first instruction sits in the file, not a run-time address</figcaption>
</figure>

## How a uprobe works

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="You look up the function's offset in the binary with readelf, then define the probe in uprobe_events. The kernel places a breakpoint at that offset in every process that runs bash, now and in the future. When bash calls readline, it traps into the kernel, which records an event that you read from trace_pipe, and the process continues.">
    <defs><marker id="upev-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 30H209" marker-end="url(#upev-head)" />
    <path class="edge" d="M371 30H449" marker-end="url(#upev-head)" />
    <path class="edge" d="M605 50V98" marker-end="url(#upev-head)" />
    <path class="edge" d="M451 120H373" marker-end="url(#upev-head)" />
    <path class="edge" d="M211 120H133" marker-end="url(#upev-head)" />
    <text class="edge-label" x="170" y="20">offset</text>
    <text class="edge-label" x="410" y="20">define</text>
    <text class="edge-label" x="412" y="110">trap</text>
    <g class="node node--muted"><rect x="1" y="10" width="130" height="40" rx="8" /><text x="66" y="30">readelf</text></g>
    <g class="node node--muted"><rect x="211" y="10" width="160" height="40" rx="8" /><text x="291" y="30">uprobe_events</text></g>
    <g class="node node--call"><rect x="451" y="10" width="308" height="40" rx="8" /><text x="605" y="30">breakpoint in every bash</text></g>
    <g class="node node--proc"><rect x="451" y="100" width="308" height="40" rx="8" /><text x="605" y="120">bash calls readline</text></g>
    <g class="node node--ok"><rect x="211" y="100" width="160" height="40" rx="8" /><text x="291" y="120">event</text></g>
    <g class="node node--muted"><rect x="1" y="100" width="130" height="40" rx="8" /><text x="66" y="120">trace_pipe</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user space <span class="flow-key flow-key--call"></span>kernel: the probe belongs to the file, so it hits every process that runs it</figcaption>
</figure>

Each hit is a trap into the kernel, about 1 to 2 µs. That is fine for `readline()`, but not for `malloc()` on a busy server.

## A first probe

Find the function's address in the symbol table, then create, enable, read, and clean up:

```
# readelf -s /bin/bash | grep -w readline
  1069: 00000000000d4f30   188 FUNC    GLOBAL DEFAULT   16 readline
# cd /sys/kernel/tracing
# echo 'p:bashread /bin/bash:0xd4f30' >> uprobe_events
# echo 1 > events/uprobes/bashread/enable
# cat trace_pipe
            bash-2814    [003] ..... 10412.338401: bashread: (0x5a1c3e8d4f30)
            bash-2814    [003] ..... 10415.902266: bashread: (0x5a1c3e8d4f30)
            bash-7301    [006] ..... 10418.110725: bashread: (0x61f09b2d4f30)
^C
# echo 0 > events/uprobes/bashread/enable
# echo '-:bashread' >> uprobe_events
```

Each line is a bash shell asking for a command line. The address in brackets is where the probe sits in that process's memory: it differs per process (address space randomization), but the last digits match the offset.

## Symbol address vs file offset

`readelf -s` prints a symbol's **virtual address**, but uprobes want a **file offset**. They are equal when the code segment is loaded at the same offset it has in the file, which is the case for most position-independent executables and libraries today, `bash` included. When they differ, convert with the program headers:

```
# readelf -lW /bin/bash | grep 'LOAD.*R E'
  LOAD  0x02e000 0x000000000002e000 0x000000000002e000 0x0c2d1d 0x0c2d1d R E 0x1000
```

The columns are file offset, virtual address, physical address, sizes, flags. Use **file offset = symbol address − segment address + segment offset**. Here the segment's address and offset are equal, so the symbol address is the file offset.

> **Note:** the book warns that PIE binaries and address space randomization can break this. Randomization doesn't matter, because the offset is into the file, not into memory; what matters is the address-to-offset conversion above.

> **Note:** a wrong offset that lands in the middle of an instruction corrupts the code, and every process using that file can crash. Tools such as `perf probe -x`, bpftrace and BCC look up symbols and offsets for you; prefer them for real work and use raw `uprobe_events` when they are not available.

## Arguments and return values

Fetch args work like those of [kprobe events]({{ site.baseurl }}{% link _perf/14-06-kprobe-events.md %}): registers (`%di` is the first argument on x86_64), `$stackN`, `$retval`, `$comm`, memory dereferences and types. The `string` type reads from the process's memory.

`readline()` returns the line the user typed. Print it with a return probe:

```
# echo 'r:bashline /bin/bash:0xd4f30 line=+0($retval):string' >> uprobe_events
# echo 1 > events/uprobes/bashline/enable
# cat trace_pipe
            bash-2814    [003] ..... 10530.402881: bashline: (0x5a1c3e8a12b4 <- 0x5a1c3e8d4f30) line="df -h"
            bash-2814    [003] ..... 10533.774140: bashline: (0x5a1c3e8a12b4 <- 0x5a1c3e8d4f30) line="systemctl status nginx"
^C
# echo 0 > events/uprobes/bashline/enable
# echo '-:bashline' >> uprobe_events
```

`+0($retval)` reads memory at the returned pointer, and `:string` prints it as text. The part in brackets is "returned to `0x...a12b4` from `0x...d4f30`".

Filters and triggers work on the fields you named, as for kprobes and tracepoints (see [Tracepoint events]({{ site.baseurl }}{% link _perf/14-05-tracepoint-events.md %})):

```
# echo 'line ~ "*rm *"' > events/uprobes/bashline/filter
```

For USDT probes with a semaphore, add its offset in parentheses: `PATH:OFFSET(REF_CTR_OFFSET)`. The kernel then flips the semaphore, so the application knows a tracer is listening.

## Counting hits

`uprobe_profile` counts hits per uprobe event:

```
# cat uprobe_profile
  /bin/bash bashread                                                         14
```

| Column | Meaning |
|---|---|
| 1 | the binary |
| 2 | the event name (its definition is in `uprobe_events`) |
| 3 | hits |

As with kprobes, uprobes created by `perf`, BCC or bpftrace go through `perf_event_open()` and don't appear here.

> **Key idea:** a uprobe event is a breakpoint written into a binary file, addressed by path and file offset, that fires in every process running it. It is powerful but blunt, and each hit costs a trap, so keep it off hot functions and let higher-level tools compute offsets when you can.
