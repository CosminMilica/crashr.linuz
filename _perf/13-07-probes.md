---
title: "Probes"
order: 7
level: perf
summary: "Create kprobes, uprobes and USDT events with perf probe, record their arguments, and clean them up."
topics: ["perf probe", "kprobes", "uprobes", "USDT"]
takeaways:
  - "`perf probe` creates kprobes, uprobes and USDT events that then behave like tracepoints."
  - "Probes stay in the kernel after perf exits, so remove them with `perf probe --del`."
  - "Arguments need kernel debuginfo, or you read registers yourself (x86-64: `%di`, `%si`, `%dx`, `%cx`, `%r8`, `%r9`)."
  - "`perf probe -x LIB --add fopen` makes a uprobe; each hit costs about a microsecond and can break on new versions."
  - "For USDT, run `perf buildid-cache --add BINARY` first; perf prints their arguments as raw numbers."
---

## Probe events

perf calls kprobes, uprobes and USDT probes **probe events**. Unlike tracepoints they don't exist until you create one with `perf probe`. After that the new event is listed as a **Tracepoint event** and every perf command can use it, until you delete it.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 80" role="img" aria-label="The life of a probe: perf probe --add creates the event probe:fn in the kernel, perf record -e traces it, perf script reads the result, and perf probe --del removes the probe.">
    <defs><marker id="probes-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 50H167" marker-end="url(#probes-head)" />
    <path class="edge" d="M279 50H315" marker-end="url(#probes-head)" />
    <path class="edge" d="M437 50H473" marker-end="url(#probes-head)" />
    <path class="edge" d="M575 50H611" marker-end="url(#probes-head)" />
    <text class="edge-label" x="149" y="20">create</text>
    <text class="edge-label" x="297" y="20">trace</text>
    <text class="edge-label" x="455" y="20">read</text>
    <text class="edge-label" x="593" y="20">clean up</text>
    <g class="node node--proc"><rect x="1" y="30" width="130" height="40" rx="8" /><text x="66" y="50">probe --add</text></g>
    <g class="node node--call"><rect x="169" y="30" width="110" height="40" rx="8" /><text x="224" y="50">probe:fn</text></g>
    <g class="node node--proc"><rect x="317" y="30" width="120" height="40" rx="8" /><text x="377" y="50">record -e</text></g>
    <g class="node node--ok"><rect x="475" y="30" width="100" height="40" rx="8" /><text x="525" y="50">script</text></g>
    <g class="node node--muted"><rect x="613" y="30" width="146" height="40" rx="8" /><text x="686" y="50">probe --del</text></g>
  </svg>
  <figcaption>All four steps are perf subcommands; the probe lives in the kernel between create and clean up</figcaption>
</figure>

| Kind | Created with | perf names it |
|---|---|---|
| kprobe | `perf probe FUNC` | `probe:FUNC` |
| kretprobe | `perf probe FUNC%return` | `probe:FUNC__return` |
| uprobe | `perf probe -x BINARY FUNC` | `probe_BINARY:FUNC`, e.g. `probe_libc:fopen` |
| USDT | `perf probe sdt_PROVIDER:NAME` | `sdt_PROVIDER:NAME` |

## kprobes

Trace calls to the kernel's `do_nanosleep()`:

```
# perf probe --add do_nanosleep
Added new event:
  probe:do_nanosleep   (on do_nanosleep)

You can now use it in all perf tools, such as:

	perf record -e probe:do_nanosleep -aR sleep 1

# perf record -e probe:do_nanosleep -a -- sleep 5
[ perf record: Captured and wrote 0.884 MB perf.data (412 samples) ]
# perf script
           sleep 30211 [003] 95120.338104: probe:do_nanosleep: (ffffffffa93b2c40)
       containerd   981 [001] 95120.340577: probe:do_nanosleep: (ffffffffa93b2c40)
         node_exp  1422 [005] 95120.351962: probe:do_nanosleep: (ffffffffa93b2c40)
[...]
# perf probe --del do_nanosleep
Removed event: probe:do_nanosleep
```

| Command | Does |
|---|---|
| `perf probe --funcs='tcp_*'` | lists probeable kernel functions matching a pattern |
| `perf probe -l` | lists probes you created |
| `perf probe 'do_nanosleep%return $retval'` | probes the return and records the return value |
| `perf probe --del 'probe:*'` | removes all your kprobes |

> **Note:** probes stay in the kernel after perf exits. Delete them when you're done, or they will still be there, unused, until the next reboot.

### Recording arguments

The arguments are what make a probe useful. There are four ways to get them:

| Way | How | Catch |
|---|---|---|
| debuginfo | `perf probe --vars do_nanosleep`, then `perf probe 'do_nanosleep mode'` | needs kernel debuginfo: the `-dbgsym` package (Ubuntu), `dnf debuginfo-install kernel` (Fedora), or a debuginfod server |
| reference system | on a machine with the same kernel and debuginfo, `perf probe -nv 'do_nanosleep mode'` prints the register (`mode=%si:x32`); use that string on the target | only valid for the exact same kernel build and CPU type |
| CPU calling convention | read arguments from registers yourself, e.g. `perf probe 'do_nanosleep mode=%si:x32'` | you must know the function's signature |
| BTF | `bpftrace -e 'fentry:do_nanosleep { @[args.mode] = count(); }'` | not through perf: `perf probe` still reads only DWARF debuginfo (checked on perf 6.12) |

On x86-64, the first six integer or pointer arguments are in fixed registers, and the return value in `%ax` (perf's `$retval`):

| Argument | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| x86-64 register | `%di` | `%si` | `%dx` | `%cx` | `%r8` | `%r9` |
| arm64 register | `%x0` | `%x1` | `%x2` | `%x3` | `%x4` | `%x5` |

```
# perf probe 'do_nanosleep mode'
# perf record -e probe:do_nanosleep -a -- sleep 5
# perf script
         node_exp  1422 [005] 95204.118842: probe:do_nanosleep: (ffffffffa93b2c40) mode=0x1
```

## uprobes

uprobes work the same way on user-space code; `-x` names the binary or library:

```
# perf probe -x /lib/x86_64-linux-gnu/libc.so.6 --add fopen
Added new event:
  probe_libc:fopen     (on fopen in /usr/lib/x86_64-linux-gnu/libc.so.6)
[...]
# perf probe -x /lib/x86_64-linux-gnu/libc.so.6 --add fopen%return
# perf probe --del 'probe_libc:*'
```

With the library's debuginfo, `perf probe -x LIB --vars fopen` lists the variables and `'fopen filename mode'` records them. Without it, use registers. `fopen(const char *filename, const char *mode)` takes two pointers, in `%di` and `%si`:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>filename= </code><small>label</small></span>
    <span class="part part--3"><code>  +0(%di)  </code><small>memory at 1st arg</small></span>
    <span class="part part--4"><code> :string</code><small>type</small></span>
  </div>
  <figcaption>Without <code>+0(...)</code>, perf would print the pointer itself, not the text it points to</figcaption>
</figure>

```
# perf probe -x /lib/x86_64-linux-gnu/libc.so.6 --add 'fopen filename=+0(%di):string mode=+0(%si):string'
# perf record -e probe_libc:fopen -a -- sleep 10
# perf script
            cron  1288 [002] 95511.004213: probe_libc:fopen: (7f1d2a46e6a0) filename="/etc/passwd" mode="re"
            sshd 30902 [004] 95511.219650: probe_libc:fopen: (7f8be1c4e6a0) filename="/etc/gai.conf" mode="re"
           mkdir 30917 [000] 95511.340128: probe_libc:fopen: (7f05a8a3e6a0) filename="/proc/filesystems" mode="re"
```

Types include `u8` to `u64`, `s8` to `s64`, `x8` to `x64` (hex) and `string`; the full syntax is in `man perf-probe`. Add `--target-ns PID` to probe a binary inside a container's mount namespace.

> **Note:** uprobes instrument the binary directly, so they can break with any new version of the program, and each hit costs about a microsecond. Prefer USDT probes when the program has them.

## USDT

USDT probes are markers compiled into a program (see [Event sources]({{ site.baseurl }}{% link _perf/04-04-event-sources.md %})). Check whether a binary has any; they live in an ELF note:

```
$ readelf -n /usr/bin/node | grep -c stapsdt
24
```

Then register the binary with perf, which reads the notes and lists the probes as **SDT events**:

```
# perf buildid-cache --add /usr/bin/node
# perf list sdt
  sdt_node:gc__done                                  [SDT event]
  sdt_node:gc__start                                 [SDT event]
  sdt_node:http__server__request                     [SDT event]
  sdt_node:http__server__response                    [SDT event]
[...]
```

An SDT event is only a description of where the probe is. Create it like any probe, which turns it into a uprobe and adds a Tracepoint event with the same name:

```
# perf probe sdt_node:http__server__request
Added new event:
  sdt_node:http__server__request (on %http__server__request in /usr/bin/node)
[...]
# perf record -e sdt_node:http__server__request -a
^C[ perf record: Captured and wrote 1.033 MB perf.data (37 samples) ]
# perf script
            node 51120 [003] 96012.447190: sdt_node:http__server__request: (55d0a3c91d20) arg1=140733924851376 arg2=140733924851344 arg3=140733924854536 arg4=52814 arg5=140733924852672 arg6=140733924851616 arg7=24
[...]
```

| Fact | Detail |
|---|---|
| Arguments | perf prints them as raw numbers (`arg1`...); strings and structs show up as addresses. bpftrace's `usdt:` probes with `str(arg0)` are easier for those |
| Semaphores | some probes fire only while a counter in the process is set; since Linux 4.20 the kernel sets it when the probe is created |
| Building in | many packages ship without USDT; some need a build option (Node.js: `./configure --with-dtrace`) |
| Clean up | `perf probe --del 'sdt_node:*'` |

> **Key idea:** `perf probe` turns kprobes, uprobes and USDT markers into trace events that `perf record` can use. Arguments need debuginfo or register names; delete probes when you are done.
