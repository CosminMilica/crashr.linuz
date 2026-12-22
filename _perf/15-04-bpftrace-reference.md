---
title: "bpftrace reference"
order: 4
level: bpf
summary: "bpftrace on one page: probe types and their arguments, flow control, operators, built-in variables, functions, map functions, and where the docs live."
topics: ["probe types", "builtins", "lhist()", "bpftrace -lv"]
takeaways:
  - "Pick the stablest probe that answers the question: tracepoint, then `fentry`, then `kprobe`."
  - "Check a probe's arguments with `bpftrace -lv`; tracepoints and `fentry` use `args.name`, kprobes use `arg0`, `arg1`."
  - "Measure an event's rate for one second first with `interval:s:1 { exit(); }` before tracing it."
  - "`count()`, `sum()`, `avg()`, `stats()`, `hist()` and `lhist(n, min, max, step)` summarize in the kernel."
  - "`system()`, `signal()` and `override()` need `--unsafe`; `override()` can break the kernel."
---

## Probe types

Each probe type is a front door to an event source you met in [Event sources]({{ site.baseurl }}{% link _perf/04-04-event-sources.md %}):

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 310" role="img" aria-label="bpftrace probe types by layer. User space: uprobe and uretprobe, and usdt. Kernel: tracepoint, kprobe and kretprobe, fentry and fexit. Events: hardware, software and watchpoint. Timers and program: profile, interval, and BEGIN and END.">
    <rect class="band" x="0" y="0" width="760" height="70" rx="10" />
    <rect class="band" x="0" y="80" width="760" height="70" rx="10" />
    <rect class="band" x="0" y="160" width="760" height="70" rx="10" />
    <rect class="band" x="0" y="240" width="760" height="70" rx="10" />
    <text class="band-label" x="16" y="35">User space</text>
    <text class="band-label" x="16" y="115">Kernel</text>
    <text class="band-label" x="16" y="195">Events</text>
    <text class="band-label" x="16" y="275">Timers</text>
    <g class="node node--proc"><rect x="160" y="15" width="285" height="40" rx="8" /><text x="302" y="35">uprobe, uretprobe</text></g>
    <g class="node node--proc"><rect x="460" y="15" width="280" height="40" rx="8" /><text x="600" y="35">usdt</text></g>
    <g class="node node--call"><rect x="160" y="95" width="180" height="40" rx="8" /><text x="250" y="115">tracepoint</text></g>
    <g class="node node--call"><rect x="355" y="95" width="190" height="40" rx="8" /><text x="450" y="115">kprobe, kretprobe</text></g>
    <g class="node node--call"><rect x="560" y="95" width="180" height="40" rx="8" /><text x="650" y="115">fentry, fexit</text></g>
    <g class="node node--muted"><rect x="160" y="175" width="180" height="40" rx="8" /><text x="250" y="195">hardware</text></g>
    <g class="node node--muted"><rect x="355" y="175" width="190" height="40" rx="8" /><text x="450" y="195">software</text></g>
    <g class="node node--muted"><rect x="560" y="175" width="180" height="40" rx="8" /><text x="650" y="195">watchpoint</text></g>
    <g class="node node--ok"><rect x="160" y="255" width="180" height="40" rx="8" /><text x="250" y="275">profile</text></g>
    <g class="node node--ok"><rect x="355" y="255" width="190" height="40" rx="8" /><text x="450" y="275">interval</text></g>
    <g class="node node--ok"><rect x="560" y="255" width="180" height="40" rx="8" /><text x="650" y="275">BEGIN, END</text></g>
  </svg>
  <figcaption>Static points (tracepoint, usdt) are stable; function probes (kprobe, fentry, uprobe) change with the code</figcaption>
</figure>

| Type | Short | Instruments |
|---|---|---|
| `tracepoint` | `t` | kernel static tracepoints |
| `rawtracepoint` | `rt` | the same points, raw arguments, a bit cheaper |
| `usdt` | `U` | user-level static probes (USDT) |
| `kprobe` / `kretprobe` | `k` / `kr` | kernel function entry / return |
| `fentry` / `fexit` | `f` / `fr` | kernel function entry / return through BPF trampolines and BTF: cheaper, typed arguments. Formerly `kfunc` / `kretfunc` |
| `uprobe` / `uretprobe` | `u` / `ur` | user function entry / return |
| `software` | `s` | kernel software events: `page-faults`, `cs`, `cpu-clock`... |
| `hardware` | `h` | CPU counters (PMCs): `cycles`, `cache-misses`... (not in most VMs) |
| `watchpoint` | `w` | reads or writes of a memory address |
| `profile` | `p` | timed sampling on all CPUs: `profile:hz:99` |
| `interval` | `i` | a timer on one CPU, for periodic output: `interval:s:1` |
| `BEGIN` / `END` | | program start / end |

Some events fire very often (scheduler switches, allocations, packets). Prefer rarer events when they answer the question, and measure the rate first, for one second only:

```
# bpftrace -e 'k:vfs_read { @ = count(); } interval:s:1 { exit(); }'
Attached 2 probes

@: 38211
```

As a rough guide, fewer than 100,000 events per second per probe is low frequency on a current server.

## Probe arguments

| Probe | Arguments |
|---|---|
| `tracepoint`, `rawtracepoint` | `args.field`, names from the tracepoint format |
| `fentry`, `fexit` | `args.name`, typed from BTF; `fexit` also has `retval` with its real type |
| `kprobe`, `uprobe`, `usdt` | `arg0`, `arg1`, ... as plain 64-bit integers |
| `kretprobe`, `uretprobe` | `retval`, the raw return register |

`-lv` lists the arguments of a probe:

```
# bpftrace -lv 'tracepoint:syscalls:sys_enter_read'
tracepoint:syscalls:sys_enter_read
    int __syscall_nr
    unsigned int fd
    char * buf
    size_t count
# bpftrace -lv 'fentry:vfs_read'
fentry:vmlinux:vfs_read
    struct file * file
    char * buf
    size_t count
    loff_t * pos
```

So `tracepoint:syscalls:sys_enter_read { @req = hist(args.count); }` gives a histogram of requested read sizes.

## Flow control

Tests use the usual comparisons: `==`, `!=`, `>`, `<`, `>=`, `<=`, combined with `&&`, `||`, `!` and parentheses.

| Construct | Syntax |
|---|---|
| filter | `probe /test/ { ... }` |
| ternary | `$abs = $x >= 0 ? $x : -$x;` |
| if | `if (test) { ... } else if (test) { ... } else { ... }` |
| unrolled loop | `unroll (4) { ... }` |
| range loop | `for ($i : 0..10) { ... }` (end excluded) |
| map loop | `for ($kv : @m) { ... }` with `$kv.0` the key, `$kv.1` the value |
| while loop | `while (test) { ... }` (Linux 5.3+) |

A fragment from a TCP tool that handles both address families (`$sk` is a `struct sock *`):

```
if ($family == 2) {
	// IPv4
	$addr = ntop(2, $sk->__sk_common.skc_daddr);
} else {
	// IPv6
	$addr = ntop(10, $sk->__sk_common.skc_v6_daddr.in6_u.u6_addr8);
}
```

> **Note:** the book lists only `unroll` and `while`. Newer bpftrace adds the two `for` loops (not in 0.20) and marks `while` deprecated, because bounded `for` ranges are easier for the verifier to accept.

## Operators

Integer math and bit operations, as in C:

| Operator | Meaning |
|---|---|
| `=` | assignment |
| `+ - * / %` | arithmetic, integers only |
| `++ --` | increment, decrement |
| <code>&amp; &#124; ^ ~</code> | bitwise and, or, xor, not |
| `<< >>` | shift left, right |
| `+= -= *= /= %=` and friends | compound assignment |

## Built-in variables

| Variable | Holds |
|---|---|
| `pid` / `tid` | process ID / thread ID |
| `uid`, `username` | user ID, user name |
| `comm` | process name |
| `nsecs` | timestamp in nanoseconds |
| `elapsed` | nanoseconds since bpftrace started |
| `cpu`, `ncpus` | current CPU, number of CPUs |
| `kstack` / `ustack` | kernel / user stack trace |
| `arg0`...`argN`, `args`, `retval` | probe arguments and return value (see above) |
| `func` | name of the traced function |
| `probe` | full name of the current probe |
| `curtask` | the current `task_struct` |
| `cgroup` | cgroup v2 ID of the current process |
| `cpid` | PID of the command started with `-c` |
| `$1`, `$2`... | positional arguments of the program |

All refer to whatever was running when the probe fired.

## Functions

| Function | Does |
|---|---|
| `printf(fmt, ...)` | formatted print |
| `time(fmt)` / `strftime(fmt, ns)` | print / format the time |
| `join(argv)` | print an array of strings with spaces |
| `str(p [, len])` | string from a pointer |
| `buf(p, len)` | bytes as a hex-escaped string |
| `kstack(n)` / `ustack(n)` | stack trace, at most `n` frames |
| `ksym(addr)` / `usym(addr)` | address to symbol name |
| `kaddr(name)` / `uaddr(name)` | symbol name to address |
| `ntop([af,] addr)` | IPv4 or IPv6 address as text |
| `path(p)` | full path from a `struct path` (only in the `fentry` probes the kernel allows) |
| `cgroupid(path)` | cgroup ID of a `/sys/fs/cgroup/...` path |
| `sizeof(x)`, `offsetof(s, f)` | sizes and offsets of types |
| `cat(file)` | print a file |
| `exit()` | end the program |
| `system(fmt, ...)` | run a shell command (`--unsafe`) |
| `signal(sig)` | send a signal to the current task (`--unsafe`) |
| `override(rc)` | force a kprobe's return value (`--unsafe`; can break the kernel) |

**Asynchronous** functions don't act in the kernel: they queue a message that bpftrace handles in user space a moment later. That covers `printf()`, `time()`, `join()`, `cat()`, `system()` and `exit()`, and the symbol lookup of `ksym()`, `usym()`, `kstack` and `ustack`. Don't expect their output to line up exactly in time with other events.

## Map functions

| Function | Keeps |
|---|---|
| `count()` | number of events |
| `sum(n)`, `avg(n)`, `min(n)`, `max(n)` | total, mean, minimum, maximum |
| `stats(n)` | count, average and total together |
| `hist(n)` | power-of-two histogram |
| `lhist(n, min, max, step)` | linear histogram |
| `delete(@m[key])` | removes one key (`delete(@m, key)` in new versions) |
| `has_key(@m, key)` | is the key there? |
| `print(@m)` | prints a map now |
| `clear(@m)` / `zero(@m)` | removes all keys / sets all values to 0 |

`print()`, `clear()` and `zero()` are asynchronous too. A linear histogram with a step of 1 shows each value on its own, here the file descriptors each process reads from:

```
# bpftrace -e 'tracepoint:syscalls:sys_enter_read { @fd[comm] = lhist(args.fd, 0, 100, 1); }'
Attached 1 probe
^C
[...]
@fd[postgres]:
[7]                  412 |@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@|
[8]                    0 |                                                    |
[9]                   38 |@@@@                                                |
[10]                   0 |                                                    |
[11]                 251 |@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@                     |
```

Older versions print the buckets as ranges, `[7, 8)`: square bracket means "from, included", round bracket "to, excluded".

## Documentation

| Where | What |
|---|---|
| `man bpftrace` | the command line |
| `docs/language.md` | the language, in full |
| `docs/stdlib.md` | every built-in variable and function |
| `docs/migration_guide.md` | what changed between versions; read it when old scripts break |
| `docs/tutorial_one_liners.md` | a short tutorial built from one-liners |
| `man execsnoop.bt` | each shipped tool, with examples |
| *BPF Performance Tools* (Gregg, 2019) | the language in depth, and 100+ tools by target |

All in `github.com/bpftrace/bpftrace`. The old `docs/reference_guide.md` the book cites is now only an index to these pages. bpftrace examples for each resource are spread through this course: CPUs in [BPF tools]({{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %}), applications in [App toolkit]({{ site.baseurl }}{% link _perf/05-05-app-toolkit.md %}), and memory, file systems, disks and networking in their own sections.

> **Key idea:** pick the stablest probe that answers the question (tracepoint, then fentry, then kprobe), check its arguments with `bpftrace -lv`, and summarize with map functions. When a script from an older source fails, the migration guide usually explains why.
