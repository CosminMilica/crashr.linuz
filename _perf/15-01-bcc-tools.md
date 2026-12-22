---
title: "BCC tools"
order: 1
level: bpf
summary: "BPF front ends, installing BCC and libbpf-tools, the single- and multi-purpose tools, and one-liners for funccount, stackcount, trace and argdist."
topics: ["bcc", "libbpf-tools", "funccount", "trace"]
takeaways:
  - "BPF tools run a small program in the kernel per event, so only the finished summary reaches user space."
  - "Run ready-made BCC tools for common questions; write bpftrace for anything new, in minutes."
  - "libbpf-tools are CO-RE C rewrites that need BTF (`/sys/kernel/btf/vmlinux`), not Clang or kernel headers."
  - "Single-purpose tools give a useful default with no options, e.g. `biolatency -mF 10 1` splits latency by I/O flags."
  - "For anything else use `funccount`, `stackcount`, `trace` and `argdist`; kernel function names change between versions."
---

## Why BPF tools

Most tracers copy every event to user space and process it there. A BPF tool runs a small program **inside the kernel** each time an event fires: it can filter, remember a timestamp, compute a latency and add it to a histogram. User space only reads the finished summary. That makes tools cheap enough for production that would cost too much otherwise (how BPF works inside the kernel is in [Linux & BPF]({{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %})).

Questions they answer in one command:

- What is the disk I/O latency, as a histogram?
- How long do threads wait for a CPU?
- Are applications slowed down by file system latency?
- Which TCP sessions happen, and how long do they last?
- Which code paths block, and for how long?

You don't write raw BPF. You use a **front end**:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="Three ways to get a BPF program into the kernel. A BCC Python tool compiles its C code with Clang every time it starts. A libbpf-tools binary was compiled once and adapts to the running kernel using BTF. A bpftrace program is compiled with LLVM when it starts. All three load BPF programs and maps into the kernel.">
    <defs><marker id="bcc-front-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 30H258" marker-end="url(#bcc-front-head)" />
    <path class="edge" d="M201 100H258" marker-end="url(#bcc-front-head)" />
    <path class="edge" d="M201 170H258" marker-end="url(#bcc-front-head)" />
    <path class="edge" d="M461 30H518" marker-end="url(#bcc-front-head)" />
    <path class="edge" d="M461 100H518" marker-end="url(#bcc-front-head)" />
    <path class="edge" d="M461 170H518" marker-end="url(#bcc-front-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="200" height="40" rx="8" /><text x="101" y="30">BCC Python tool</text></g>
    <g class="node node--ok"><rect x="1" y="80" width="200" height="40" rx="8" /><text x="101" y="100">libbpf-tools</text></g>
    <g class="node node--proc"><rect x="1" y="150" width="200" height="40" rx="8" /><text x="101" y="170">bpftrace script</text></g>
    <g class="node node--muted"><rect x="260" y="10" width="200" height="40" rx="8" /><text x="360" y="30">Clang at start</text></g>
    <g class="node node--muted"><rect x="260" y="80" width="200" height="40" rx="8" /><text x="360" y="100">built once + BTF</text></g>
    <g class="node node--muted"><rect x="260" y="150" width="200" height="40" rx="8" /><text x="360" y="170">LLVM at start</text></g>
    <g class="node node--call"><rect x="520" y="10" width="198" height="180" rx="8" /><text x="619" y="78">kernel</text><text x="619" y="100">verifier, JIT</text><text x="619" y="122">maps</text></g>
  </svg>
  <figcaption>Three front ends, one kernel engine: they differ in when the program is compiled</figcaption>
</figure>

| | BCC | bpftrace |
|---|---|---|
| Best for | complete, polished tools | one-liners and short custom scripts |
| Tools shipped | 100+ | about 40, plus 100+ in the *BPF Performance Tools* book repo |
| Tool options | many (`-h`, `-p PID`, intervals, ...) | usually none, or one argument |
| Language | Python (or C/C++ with libbpf) around kernel C | its own small awk-like language |
| Output | anything | text or JSON; counts, sums, stats, histograms |
| Typical length | a few hundred lines | a few dozen lines |
| Effort | hard | easy |

The rest of this module is BCC. bpftrace starts in [bpftrace one-liners]({{ site.baseurl }}{% link _perf/15-02-bpftrace-one-liners.md %}).

## Installing

BCC is the **BPF Compiler Collection**: a big set of ready tools plus a framework to build more. Packages have different names per distribution:

| Distribution | Package | Tools are called |
|---|---|---|
| Debian, Ubuntu | `bpfcc-tools` | `biolatency-bpfcc`, ... in `/usr/sbin` |
| Fedora, RHEL | `bcc-tools` | `/usr/share/bcc/tools/biolatency`, ... |
| Debian, Ubuntu | `libbpf-tools` | `biolatency`, ... in `/usr/sbin` |
| Fedora, RHEL | `libbpf-tools` | `bpf-biolatency`, ... |

The first two are the classic **Python** tools. Each one carries its kernel program as C source and compiles it with Clang every time it starts. That needs LLVM and the kernel headers on the host, takes a second or two and a lot of memory.

**libbpf-tools** are C rewrites of the same tools, compiled once. They use **CO-RE** (compile once, run everywhere): at load time, libbpf reads the running kernel's type information (**BTF**, `/sys/kernel/btf/vmlinux`) and fixes up structure offsets. Small binaries, instant start, no compiler on the host. Prefer them in production. The Python versions remain the only home of the multi-purpose tools below (`trace`, `argdist`, `funccount`, `stackcount`).

Kernel needs: `CONFIG_BPF=y`, `CONFIG_BPF_SYSCALL=y`, `CONFIG_BPF_EVENTS=y`, and for CO-RE `CONFIG_DEBUG_INFO_BTF=y`. Every major distribution kernel of the 6.x era has all of them.

```
$ ls /sys/kernel/btf/vmlinux              # present: CO-RE tools will work
/sys/kernel/btf/vmlinux
$ sudo apt install linux-headers-$(uname -r)   # only for the Python tools
```

> **Note:** the book asks for Linux 4.9 or newer. Today that is a given; what matters is BTF. If a Python tool fails with "Unable to find kernel headers", install the headers package for your running kernel, or use the libbpf-tools version. All tools need root (see [sudo]({{ site.baseurl }}{% link _modules/02-20-sudo.md %})).

This section uses the short names (`biolatency`, not `biolatency-bpfcc`).

## What the tools cover

There is a tool for almost every layer:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Applications and runtimes</span><span class="stack-mode">user space</span></div>
    <ul><li>databases: dbslower, dbstat, mysqld_qslower</li><li>runtimes: javacalls, pythoncalls, nodegc</li><li>DNS: gethostlatency</li><li>allocations: memleak</li><li>TLS: sslsniff</li><li>shell: bashreadline</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Kernel</span><span class="stack-mode">kernel</span></div>
    <ul><li>syscalls: syscount, execsnoop, opensnoop, killsnoop</li><li>file systems: ext4slower, xfsdist, vfsstat, filelife, cachestat</li><li>block I/O: biolatency, biosnoop, biotop, bitesize</li><li>scheduler: runqlat, runqlen, cpudist, profile, offcputime</li><li>memory: drsnoop, oomkill, slabratetop</li><li>network: tcplife, tcpretrans, tcptop, tcpconnect</li><li>locks: klockstat</li><li>interrupts: hardirqs, softirqs</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Hardware</span></div>
    <ul><li>CPU caches: llcstat</li><li>CPU clock rate: cpufreq (libbpf-tools)</li></ul>
  </div>
  <figcaption>Single-purpose tools by layer; the multi-purpose tools reach any of them</figcaption>
</figure>

## Single-purpose tools

Most tools do **one job** with useful defaults: you run `biolatency` with no options and get just enough to act on. Options exist for when you need more, such as `-F` to split the histogram by I/O flags:

```
# biolatency -mF 10 1
Tracing block device I/O... Hit Ctrl-C to end.

flags = Read
     msecs               : count     distribution
         0 -> 1          : 18742    |****************************************|
         2 -> 3          : 361      |                                        |
         4 -> 7          : 12       |                                        |

flags = Sync-Write
     msecs               : count     distribution
         0 -> 1          : 4020     |****************************************|
         2 -> 3          : 0        |                                        |
         4 -> 7          : 3        |                                        |
         8 -> 15         : 211      |**                                      |
```

Reads are fast. Sync writes have a second mode at 8 to 15 ms: a few slow flushes worth chasing. The kernel built both histograms; the tool only printed the counts.

A selection (the CPU ones are covered in [BPF tools]({{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %}), the application ones in [App toolkit]({{ site.baseurl }}{% link _perf/05-05-app-toolkit.md %})):

| Tool | Shows |
|---|---|
| `execsnoop` | every new process, with arguments |
| `opensnoop` | every file open, with result |
| `syscount` | syscall counts and latency, by type or process |
| `biolatency` / `biosnoop` / `biotop` | disk I/O latency histogram / each I/O / top-like view |
| `ext4slower`, `xfsslower`, `nfsslower` | file system operations slower than a threshold (10 ms default) |
| `ext4dist`, `xfsdist`, `btrfsdist` | file system latency histograms per operation |
| `filelife` | files created and deleted shortly after |
| `cachestat` | page cache hit ratio |
| `runqlat` / `runqslower` | CPU run queue wait histogram / each long wait |
| `offcputime` / `wakeuptime` | blocked time by stack / by waker stack |
| `drsnoop` | direct reclaim stalls, per process |
| `oomkill` | OOM kills, with the memory situation |
| `memleak` | allocations not yet freed, by stack |
| `tcplife` | each TCP session: duration, bytes, ports |
| `tcpretrans` | each TCP retransmit, with connection state |
| `tcptop` | TCP throughput by connection |
| `gethostlatency` | DNS lookup latency through libc |
| `klockstat` | kernel mutex wait and hold times |
| `llcstat` | last-level cache misses by process |
| `killsnoop` | signals sent, by whom to whom |

## Multi-purpose tools

A few tools take **any** event you name, a bit like `perf`. They are powerful but you must know what to ask for:

| Tool | What it does |
|---|---|
| `funccount` | counts calls to kernel or user functions, tracepoints or USDT probes |
| `stackcount` | counts the stack traces that led to an event |
| `trace` | prints a line per event, with a `printf`-style format and filters |
| `argdist` | histogram or count of a function's arguments or return value |
| `funclatency` | latency histogram of one function |
| `funcslower` | each call of a function slower than a threshold |

Event names follow one pattern: a type prefix, a library (empty for the kernel, `c` for libc) and a function. `argdist` adds the type and value to collect:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>p</code><small>entry</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>c</code><small>libc</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>write(int fd)</code><small>function</small></span>
    <span class="part part--plain"><code>:int:</code><small>type</small></span>
    <span class="part part--4"><code>fd</code><small>value</small></span>
  </div>
  <figcaption>Count libc <code>write()</code> calls by file descriptor. Prefixes: <code>p</code> entry, <code>r</code> return, <code>t</code> tracepoint, <code>u</code> USDT</figcaption>
</figure>

## One-liners

All trace the whole system until `Ctrl-C`, unless noted.

| Tool | One-liner | What it does |
|---|---|---|
| funccount | `funccount 'vfs_*'` | count VFS calls |
| | `funccount -i 1 'tcp_send*'` | TCP send calls, per second |
| | `funccount -i 1 't:block:*'` | block I/O events per second, by type |
| | `funccount -i 1 c:getaddrinfo` | DNS lookups through libc per second |
| stackcount | `stackcount t:block:block_rq_insert` | stacks that queue disk I/O |
| | `stackcount -P ip_output` | stacks that send IP packets, per process |
| | `stackcount t:sched:sched_switch` | stacks that lead off CPU |
| trace | `trace 'do_sys_openat2 "%s", arg2@user'` | each file open, with its path |
| | `trace 'r::do_sys_openat2 "ret: %d", retval'` | each open's return (fd or error) |
| | `trace -U 'do_nanosleep "mode: %d", arg2'` | sleeps, with user stacks |
| | `trace 'pam:pam_start "%s: %s", arg1, arg2'` | PAM logins: service and user |
| argdist | `argdist -H 'r::vfs_read()'` | VFS read sizes (or errors), histogram |
| | `argdist -p 1005 -H 'r:c:read()'` | libc `read()` returns for PID 1005 |
| | `argdist -C 't:raw_syscalls:sys_enter():int:args->id'` | syscalls by number |
| | `argdist -H 'p::tcp_sendmsg(struct sock *sk, struct msghdr *msg, size_t size):u32:size'` | TCP send sizes, histogram |
| | `argdist -p 181 -C 'p:c:write(int fd):int:fd'` | writes by file descriptor, PID 181 |
| | `argdist -C 'r::vfs_read():u32:$PID:$latency > 100000'` | reads slower than 100 µs, by PID |

> **Note:** the book's versions use `do_sys_open` and `__vfs_read`. Since Linux 5.6 opens go through `do_sys_openat2`, and `__vfs_read` no longer exists. Kernel functions change between versions: check with `funccount` or `grep name /proc/kallsyms` first. The `@user` suffix tells `trace` the pointer is a user-space address, which current kernels require.

## A multi-tool at work

`trace` with the `printf`-like syntax, printing the path argument of every open:

```
# trace 'do_sys_openat2 "%s", arg2@user'
PID     TID     COMM            FUNC             -
41022   41022   cat             do_sys_openat2   /etc/ld.so.cache
41022   41022   cat             do_sys_openat2   /lib/x86_64-linux-gnu/libc.so.6
41022   41022   cat             do_sys_openat2   /usr/lib/locale/locale-archive
41022   41022   cat             do_sys_openat2   /etc/hostname
```

`arg2` is the second argument (counting from 1), here the file name. A filter goes in brackets before the format (`'vfs_read (arg3 > 20000) "%d bytes", arg3'` prints only reads of more than 20,000 bytes), and `-n cat` keeps only processes whose name contains `cat`. `trace` prints every event, so use it on rare events; for frequent ones use `funccount` or `argdist`, which summarize in the kernel.

## BCC or bpftrace?

Think of BCC as C programs and bpftrace as shell scripts. You use many ready-made C programs every day (`top`, `vmstat`) and write small scripts for one-off questions. Same here:

- **Run** BCC tools (or their libbpf-tools versions) for common questions.
- **Write** bpftrace for anything new. It takes minutes instead of hours.
- If a bpftrace tool proves useful and needs options or libraries, port it to libbpf later.

## Documentation

| Where | What |
|---|---|
| `tool -h` | usage and a list of examples at the end |
| `man biolatency-bpfcc` | man page for each tool (Debian, Ubuntu; `man bcc-biolatency` on Fedora) |
| `*_example.txt` | real output with commentary: `tools/` in the repo, `/usr/share/bcc/tools/doc/` on Fedora, `/usr/share/doc/bpfcc-tools/examples/doc/` on Ubuntu |
| `docs/tutorial.md` | end-user tutorial: the tools to try first |
| `docs/tutorial_bcc_python_developer.md` | writing your own BCC tools |
| `docs/reference_guide.md` | the BCC API |
| `libbpf-tools/` | the CO-RE versions and how to build them |

The repository is `github.com/iovisor/bcc`.

> **Key idea:** BCC gives you a ready tool for most performance questions, summarized in the kernel. Prefer the libbpf-tools builds where they exist, and reach for `funccount`, `stackcount`, `trace` and `argdist` when no single-purpose tool fits.
