---
title: "Live tracing"
order: 12
level: perf
summary: "perf trace: a cheaper, system-wide strace that also prints any tracepoint live, with filters and readable arguments."
topics: ["perf trace", "syscalls", "--duration", "--filter"]
takeaways:
  - "`perf trace` is a cheaper `strace`: syscall tracepoints instead of `ptrace`, and it can trace the whole system with `-a`."
  - "Narrow it with `-p`, `-e`, `--duration 10` and `--failure`."
  - "On a busy process start with `-s` for a per-thread summary."
  - "`perf trace -e block:block_rq_issue,block:block_rq_complete` watches any tracepoint live, with filters."
  - "Cheaper is not free; at hundreds of thousands of syscalls a second use a summary or `syscount`."
---

## A cheaper strace

`perf trace` prints events as they happen, with no `perf.data` file. By default it traces **system calls**, like `strace` (see [Tracing]({{ site.baseurl }}{% link _modules/08-03-tracing.md %}) in the Linux course), but it works differently:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="With strace, each system call stops the application, wakes strace through ptrace, and only then does the application resume. With perf trace, each system call fires a tracepoint that copies the event into a ring buffer, the application keeps running, and perf trace reads the buffer in batches.">
    <defs><marker id="livetr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M92 40H168" marker-end="url(#livetr-head)" />
    <path class="edge" d="M352 40H408" marker-end="url(#livetr-head)" />
    <path class="edge" d="M562 40H618" marker-end="url(#livetr-head)" />
    <path class="edge" d="M92 110H168" marker-end="url(#livetr-head)" />
    <path class="edge" d="M352 110H408" marker-end="url(#livetr-head)" />
    <path class="edge" d="M562 110H618" marker-end="url(#livetr-head)" />
    <text class="edge-label" x="130" y="30">syscall</text>
    <text class="edge-label" x="380" y="30">ptrace</text>
    <text class="edge-label" x="590" y="30">resume</text>
    <text class="edge-label" x="130" y="100">syscall</text>
    <text class="edge-label" x="380" y="100">copy</text>
    <text class="edge-label" x="590" y="100">batch</text>
    <g class="node node--proc"><rect x="1" y="20" width="90" height="40" rx="8" /><text x="46" y="40">app</text></g>
    <g class="node node--call"><rect x="170" y="20" width="180" height="40" rx="8" /><text x="260" y="40">app stopped</text></g>
    <g class="node node--muted"><rect x="410" y="20" width="150" height="40" rx="8" /><text x="485" y="40">strace</text></g>
    <g class="node node--muted"><rect x="620" y="20" width="138" height="40" rx="8" /><text x="689" y="40">app resumes</text></g>
    <g class="node node--proc"><rect x="1" y="90" width="90" height="40" rx="8" /><text x="46" y="110">app</text></g>
    <g class="node node--call"><rect x="170" y="90" width="180" height="40" rx="8" /><text x="260" y="110">tracepoint</text></g>
    <g class="node node--muted"><rect x="410" y="90" width="150" height="40" rx="8" /><text x="485" y="110">ring buffer</text></g>
    <g class="node node--ok"><rect x="620" y="90" width="138" height="40" rx="8" /><text x="689" y="110">perf trace</text></g>
  </svg>
  <figcaption>strace stops the app at every call; perf trace lets it run and reads per-CPU buffers</figcaption>
</figure>

| | `strace` | `perf trace` |
|---|---|---|
| mechanism | `ptrace`: the process stops at each call | syscall tracepoints and per-CPU buffers |
| overhead | high: syscall-heavy code can run 10x slower or worse | much lower |
| scope | the processes you attach to | also the whole system (`-a`) |
| argument decoding | very complete | good, and improving with each release |

```
# perf trace -- ls /tmp
[...]
     0.412 ( 0.009 ms): ls/48210 openat(dfd: CWD, filename: /tmp, flags: RDONLY|CLOEXEC|DIRECTORY|NONBLOCK) = 3
     0.425 ( 0.012 ms): ls/48210 getdents64(fd: 3</tmp>, dirent: 0x55f0c3a1e2a0, count: 32768) = 312
     0.441 ( 0.002 ms): ls/48210 getdents64(fd: 3</tmp>, dirent: 0x55f0c3a1e2a0, count: 32768) = 0
     0.447 ( 0.003 ms): ls/48210 close(fd: 3</tmp>) = 0
[...]
```

Each line has the time since the start (ms), the call's duration, `process/thread`, the call with its arguments, and the return value. perf calls the readable arguments **beautification**: flag names instead of numbers (`RDONLY|CLOEXEC`), the path behind a file descriptor (`3</tmp>`). Strings such as file names are copied by a small BPF program when perf was built with BPF support.

## Options

| Option | What it does |
|---|---|
| `-p PID` / `-- cmd` | trace a running process / start a command and trace it |
| `-a` | the whole system |
| `-e LIST` | only these syscalls or events; wildcards work (`-e 'open*'`), and `!` excludes (`-e '!futex'`) |
| `--duration MS` | only calls that took longer than `MS` milliseconds |
| `--failure` | only calls that failed |
| `-s` / `-S` | a per-thread summary instead of / after the events (`--errno-summary` adds error counts) |
| <code>-F maj&#124;min&#124;all</code> | also trace page faults |
| `--call-graph dwarf`, `--max-stack N` | print a stack with each event |
| `--max-events N` | stop after `N` events |
| `-o FILE` | write the output to a file |

Slow calls only, for one process:

```
# perf trace --duration 10 -p 2210
  1203.577 (12.405 ms): nginx/2210 pread64(fd: 15</srv/www/v.mp4>, buf: 0x7f3c2c01a000, count: 65536, pos: 1048576) = 65536
  1741.902 (31.877 ms): nginx/2210 fsync(fd: 14</var/log/nginx/access.log>) = 0
```

Both calls waited on the disk. The summary (`-s`) is the best start on a busy process; the Applications section shows one.

## Any event, live

`perf trace` accepts the same events as `perf record`, and prints them as they fire. Watch disk I/O being issued and completed:

```
# perf trace -e block:block_rq_issue,block:block_rq_complete
```

Each line shows the process, the device, the type (`W` write, `S` sync, `F` flush...), the sector and the size. Tracepoints take filters too. The filter can use the same names the beautifier prints, here `SHARED` for `MAP_SHARED`:

```
# perf trace -e syscalls:sys_enter_mmap --filter='flags==SHARED'
     0.000 sshd/48311 syscalls:sys_enter_mmap(len: 8192, prot: READ, flags: SHARED, fd: 5)
    42.618 rsyslogd/812 syscalls:sys_enter_mmap(len: 1048576, prot: READ|WRITE, flags: SHARED, fd: 9)
[...]
```

| Version | Change |
|---|---|
| Linux 4.19 | when you name only tracepoints with `-e`, syscalls are no longer traced as well (before, you needed `--no-syscalls`) |
| Linux 5.5 | `--filter` works with `perf trace` |

`perf trace record` saves events to `perf.data` instead, and `perf trace -i perf.data` prints them later.

> **Note:** cheaper than `strace` is not free. Every event still goes through a buffer to user space and gets formatted. On a system doing hundreds of thousands of syscalls a second, use a summary (`-s`, or `--bpf-summary` in recent perf, which counts in the kernel) or a BPF tool such as `syscount`.

> **Key idea:** `perf trace` is a system-wide `strace` that doesn't stop the process. Narrow it with `-p`, `-e`, `--duration` and `--failure`, start with `-s` on busy systems, and use `-e` to watch any tracepoint live.
