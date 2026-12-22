---
title: "bpftrace one-liners"
order: 2
level: bpf
summary: "What bpftrace is, how to install it, its ready-made tools, and one-liners for CPUs, memory, file systems, disks, networking and the kernel."
topics: ["bpftrace", "one-liners", ".bt tools", "fexit"]
takeaways:
  - "bpftrace is awk for events: a probe, an optional `/filter/`, and an action block."
  - "Maps (`@name`) print themselves on `Ctrl-C`; `hist()` gives power-of-two buckets."
  - "Run `bpftrace --version` and check `/sys/kernel/btf/vmlinux`; current syntax is `args.field` and `fentry`/`fexit`."
  - "The package ships about 40 ready `.bt` tools, many short versions of BCC tools."
  - "Do not trust `retval` in `kretprobe` for `int` errors: `-11` can look like a huge positive number."
---

## awk for events

**bpftrace** is a tracer with its own small language, modeled on `awk`. In `awk` you write a block that runs for each input line; in bpftrace you write a block that runs for each **event**. It ships ready tools too, but its real strength is answering a new question in one line.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>t:syscalls:sys_exit_read</code><small>probe</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>/args.ret &gt; 0/</code><small>filter</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>{ @bytes[comm] = hist(args.ret); }</code><small>action</small></span>
  </div>
  <figcaption>On every return from <code>read()</code> that read something, add the byte count to a histogram keyed by process name</figcaption>
</figure>

```
# bpftrace -e 't:syscalls:sys_exit_read /args.ret > 0/ { @bytes[comm] = hist(args.ret); }'
Attached 1 probe
^C

@bytes[sshd]:
[32, 64)              14 |@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@|
[64, 128)              3 |@@@@@@@@@@@                                         |

@bytes[nginx]:
[1]                  220 |@@@@@@@@@@@@@@@@@@                                  |
[2, 4)                 0 |                                                    |
[4, 8)                 0 |                                                    |
[8, 16)               41 |@@@                                                 |
[16, 32)               0 |                                                    |
[32, 64)               0 |                                                    |
[64, 128)              0 |                                                    |
[128, 256)             0 |                                                    |
[256, 512)           615 |@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@|
[512, 1K)            288 |@@@@@@@@@@@@@@@@@@@@@@@@                            |
[1K, 2K)              31 |@@                                                  |
```

`nginx` has two kinds of reads: 1-byte reads (worth a look) and requests of 256 bytes to 1 KB. When you press `Ctrl-C`, bpftrace stops and prints every map (`@` variable) on its own.

What happens between typing the line and seeing the histogram:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 160" role="img" aria-label="bpftrace compiles the program text with LLVM into BPF bytecode, the kernel verifier checks it and the JIT compiles it, then the probes are attached. Each time an event fires, the BPF program updates kernel maps. bpftrace reads the maps and prints them when the program ends.">
    <defs><marker id="bt-run-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 30H198" marker-end="url(#bt-run-head)" />
    <path class="edge" d="M371 30H408" marker-end="url(#bt-run-head)" />
    <path class="edge" d="M561 30H598" marker-end="url(#bt-run-head)" />
    <path class="edge" d="M659 50V108" marker-end="url(#bt-run-head)" />
    <path class="edge" d="M598 130H563" marker-end="url(#bt-run-head)" />
    <path class="edge" d="M408 130H373" marker-end="url(#bt-run-head)" />
    <path class="edge" d="M198 130H163" marker-end="url(#bt-run-head)" />
    <text class="edge-label" x="612" y="84">per event</text>
    <g class="node node--proc"><rect x="1" y="10" width="160" height="40" rx="8" /><text x="81" y="30">program text</text></g>
    <g class="node node--proc"><rect x="200" y="10" width="170" height="40" rx="8" /><text x="285" y="30">LLVM compile</text></g>
    <g class="node node--call"><rect x="410" y="10" width="150" height="40" rx="8" /><text x="485" y="30">verifier, JIT</text></g>
    <g class="node node--call"><rect x="600" y="10" width="118" height="40" rx="8" /><text x="659" y="30">probes</text></g>
    <g class="node node--muted"><rect x="600" y="110" width="118" height="40" rx="8" /><text x="659" y="130">event</text></g>
    <g class="node node--call"><rect x="410" y="110" width="150" height="40" rx="8" /><text x="485" y="130">maps</text></g>
    <g class="node node--proc"><rect x="200" y="110" width="170" height="40" rx="8" /><text x="285" y="130">bpftrace reads</text></g>
    <g class="node node--ok"><rect x="1" y="110" width="160" height="40" rx="8" /><text x="81" y="130">print on exit</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user space <span class="flow-key flow-key--call"></span>kernel: events only update maps, nothing is copied per event</figcaption>
</figure>

## Installing

Every major distribution packages it as `bpftrace`. It moves fast, so the version matters:

| Distribution | Package | Ready tools in |
|---|---|---|
| Debian, Ubuntu | `bpftrace` (0.20 in Ubuntu 24.04) | `/usr/sbin/*.bt` |
| Fedora, RHEL | `bpftrace` (0.2x) | `/usr/share/bpftrace/tools/*.bt` |
| any | static binary from the GitHub releases page | build or download the tools |

```
# bpftrace --version
bpftrace v0.26.0
# ls /sys/kernel/btf/vmlinux
/sys/kernel/btf/vmlinux
```

`bpftrace --info` lists the kernel features and probe types your system supports. Kernel needs are the same as BCC (`CONFIG_BPF`, `CONFIG_BPF_SYSCALL`, `CONFIG_BPF_EVENTS`), and **BTF** (`/sys/kernel/btf/vmlinux`) gives you `fentry`/`fexit` probes and kernel structs without headers. bpftrace must run as root.

> **Note:** the book uses `args->field` for tracepoint arguments and `kfunc`/`kretfunc` probes. Current bpftrace writes `args.field` (`->` still works as an alias) and calls the probes `fentry`/`fexit` (the old names still work). The project also moved from `iovisor/bpftrace` to `github.com/bpftrace/bpftrace`.

## Ready-made tools

The bpftrace package ships about 40 tools, many of them short versions of BCC tools. Each has a man page (`man biolatency.bt`) and is a good example to learn from.

| Target | Tools |
|---|---|
| processes | `execsnoop.bt`, `threadsnoop.bt`, `pidpersec.bt`, `killsnoop.bt`, `oomkill.bt` |
| CPU | `runqlat.bt`, `runqlen.bt`, `cpuwalk.bt`, `loads.bt` |
| files | `opensnoop.bt`, `statsnoop.bt`, `syncsnoop.bt`, `vfsstat.bt`, `vfscount.bt`, `writeback.bt`, `xfsdist.bt` |
| disks | `biolatency.bt`, `biosnoop.bt`, `biostacks.bt`, `bitesize.bt` |
| network | `tcpconnect.bt`, `tcpaccept.bt`, `tcplife.bt`, `tcpretrans.bt`, `tcpdrop.bt`, `tcpsynbl.bt` |
| apps, security | `gethostlatency.bt`, `bashreadline.bt`, `ssllatency.bt`, `capable.bt`, `setuids.bt` |

The *BPF Performance Tools* book repository (`github.com/brendangregg/bpf-perf-tools-book`) holds over 100 more, organized by chapter. Some were written for older kernels; read before you trust.

## One-liners

Each traces the whole system until `Ctrl-C`. They also double as small examples of the language: read them next to [Writing bpftrace]({{ site.baseurl }}{% link _perf/15-03-writing-bpftrace.md %}).

### CPUs

| What | One-liner |
|---|---|
| new processes, with arguments | `bpftrace -e 'tracepoint:syscalls:sys_enter_execve { join(args.argv); }'` |
| syscalls by process | `bpftrace -e 'tracepoint:raw_syscalls:sys_enter { @[pid, comm] = count(); }'` |
| syscalls by name | `bpftrace -e 'tracepoint:syscalls:sys_enter_* { @[probe] = count(); }'` |
| user stacks of PID 189, at 49 Hz | `bpftrace -e 'profile:hz:49 /pid == 189/ { @[ustack] = count(); }'` |
| kernel stacks at 99 Hz, idle excluded | `bpftrace -e 'profile:hz:99 /pid/ { @[kstack] = count(); }'` |

### Memory

| What | One-liner |
|---|---|
| heap growth (`brk`) by code path | `bpftrace -e 'tracepoint:syscalls:sys_enter_brk { @[ustack, comm] = count(); }'` |
| page faults by user stack | `bpftrace -e 'software:page-faults:1 { @[ustack, comm] = count(); }'` |
| page reclaim events by type | `bpftrace -e 'tracepoint:vmscan:* { @[probe]++; }'` |

### File systems

| What | One-liner |
|---|---|
| files opened, by process | `bpftrace -e 't:syscalls:sys_enter_openat { printf("%s %s\n", comm, str(args.filename)); }'` |
| `read()` sizes (and errors) | `bpftrace -e 'tracepoint:syscalls:sys_exit_read { @ = hist(args.ret); }'` |
| VFS calls by function | `bpftrace -e 'kprobe:vfs_* { @[probe] = count(); }'` |
| ext4 events by type | `bpftrace -e 'tracepoint:ext4:* { @[probe] = count(); }'` |

### Disks

| What | One-liner |
|---|---|
| I/O size histogram | `bpftrace -e 't:block:block_rq_issue { @bytes = hist(args.bytes); }'` |
| user stacks that issue I/O | `bpftrace -e 't:block:block_rq_issue { @[ustack] = count(); }'` |
| I/O by type flags (R, W, S, M...) | `bpftrace -e 't:block:block_rq_issue { @[args.rwbs] = count(); }'` |

### Networking

| What | One-liner |
|---|---|
| `accept()` by process | `bpftrace -e 't:syscalls:sys_enter_accept* { @[pid, comm] = count(); }'` |
| socket bytes sent and received, by process | `bpftrace -e 'fexit:sock_sendmsg,fexit:sock_recvmsg /retval > 0/ { @[pid, comm] = sum(retval); }'` |
| TCP send sizes | `bpftrace -e 'k:tcp_sendmsg { @send_bytes = hist(arg2); }'` |
| TCP receive sizes | `bpftrace -e 'fexit:tcp_recvmsg /retval >= 0/ { @recv_bytes = hist(retval); }'` |
| UDP send sizes | `bpftrace -e 'k:udp_sendmsg { @send_bytes = hist(arg2); }'` |

### Applications

| What | One-liner |
|---|---|
| bytes requested from `malloc()`, by stack (high overhead) | `bpftrace -e 'uprobe:libc:malloc { @[ustack(5)] = sum(arg0); }'` |
| signals: sender, target, number | `bpftrace -e 't:syscalls:sys_enter_kill { printf("%s -> PID %d SIG %d\n", comm, args.pid, args.sig); }'` |

### Kernel

| What | One-liner |
|---|---|
| kernel functions starting with `attach` | `bpftrace -e 'kprobe:attach* { @[probe] = count(); }'` |
| `vfs_write()` sizes (third argument) | `bpftrace -e 'kprobe:vfs_write { @[arg2] = count(); }'` |
| `vfs_read()` latency histogram | `bpftrace -e 'k:vfs_read { @ts[tid] = nsecs; } kr:vfs_read /@ts[tid]/ { @ = hist(nsecs - @ts[tid]); delete(@ts[tid]); }'` |
| stacks that lead to a context switch | `bpftrace -e 't:sched:sched_switch { @[kstack, ustack, comm] = count(); }'` |

> **Note:** the book reads return values with `kretprobe` (`kr:`). There `retval` is the raw 64-bit register, so an `int` error like `-11` can look like a huge positive number and slip through `/retval >= 0/`. `fexit` knows the real return type, so the filter works. The book's `exceptions:page_fault_user` tracepoint exists only on x86; `software:page-faults` works everywhere. And `uprobe:libc:malloc` finds the library for you, whatever its path.

> **Key idea:** bpftrace is `awk` for kernel and application events: probe, optional filter, action. Its ready tools cover the common cases, and one-liners like these answer the rest in seconds.
