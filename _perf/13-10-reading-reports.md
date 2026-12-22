---
title: "Reading reports"
order: 10
level: perf
summary: "perf report: summarize perf.data in the interactive TUI or as text, and read Self, Children and call graphs."
topics: ["perf report", "--stdio", "--no-children", "caller"]
takeaways:
  - "Use the TUI to explore and `--stdio` to share a report you can paste into a ticket."
  - "In a flat profile, `[.]` marks user code and `[k]` kernel code; small sample counts are noise."
  - "`Self` finds the function burning CPU; `Children` finds the expensive code path including callees."
  - "Add `--no-children` to see hot functions first instead of `main` near 100%."
  - "Caller order starts at the root; `-g callee` starts at the running function and shows how you got there."
---

## Two interfaces

`perf report` reads `perf.data` and sums the samples up by process, library and function. It has two faces:

| Interface | When |
|---|---|
| TUI (`--tui`, the default in a terminal) | exploring: expand call chains, zoom into a thread or library, jump to annotated code |
| text (`--stdio`) | saving and sharing: a plain report you can redirect to a file and paste into a ticket or chat |

| Option | What it does |
|---|---|
| `-i FILE` | read another file instead of `perf.data` |
| `-n` | add a column with the number of samples |
| `--sort KEYS` | group by other keys, e.g. `--sort comm,dso,sym` |
| `--no-children` | sort by time in the function itself (see below) |
| `-g OPTIONS` | how to print call graphs: `caller`, `callee`, `none`, a minimum percent |
| `--percent-limit N` | hide entries under `N` percent |
| `--comm NAME`, `--pid PID` | only samples from these processes |
| `--header-only` | only the metadata: host, CPU, kernel, perf command line |

When perf's output goes to a pipe instead of a terminal, it switches to text by itself.

## A flat profile

A CPU profile without stack traces gives one line per function:

```
# perf record -F 99 -a -- sleep 30
[ perf record: Woken up 3 times to write data ]
[ perf record: Captured and wrote 1.912 MB perf.data (23760 samples) ]
# perf report --stdio -n --sort comm,dso,sym
# Samples: 23K of event 'cycles:P'
#
# Overhead  Samples  Command       Shared Object      Symbol
    14.83%     3524  redis-server  redis-server       [.] dictFind
     9.12%     2167  redis-server  [kernel.kallsyms]  [k] _copy_to_iter
     7.40%     1758  redis-server  libc.so.6          [.] __memmove_avx_unaligned_erms
     5.96%     1416  redis-server  [kernel.kallsyms]  [k] tcp_sendmsg_locked
     4.27%     1015  redis-server  redis-server       [.] siphash
[...]
```

| Column | Meaning |
|---|---|
| `Overhead` | share of all samples |
| `Samples` | number of samples (from `-n`). Small counts are noise |
| `Command` | process (thread) name |
| `Shared Object` | the binary or library; `[kernel.kallsyms]` is the kernel |
| `Symbol` | the function: `[.]` user code, `[k]` kernel code |

In the TUI, the same list is interactive:

| Key | Action |
|---|---|
| `+` / `E` / `C` | expand one call chain / expand all / collapse all |
| `a` | annotate: show the function's instructions with sample counts |
| `d` / `t` | zoom into this library (DSO) / this thread |
| `/`, `h`, `q` | filter by name, help, back or quit |

`perf annotate` gives the same annotated view from the command line.

## Self and Children

When the profile has stack traces (`-g`), each function gets two numbers:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 110" role="img" aria-label="main calls handle, which calls parse. main runs itself in 10 percent of samples and is on the stack in 100 percent. handle runs itself in 30 percent and is on the stack in 90 percent. parse runs in 60 percent, and its self and children values are both 60 percent.">
    <defs><marker id="readrep-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 30H243" marker-end="url(#readrep-head)" />
    <path class="edge" d="M396 30H487" marker-end="url(#readrep-head)" />
    <text class="edge-label" x="198" y="20">calls</text>
    <text class="edge-label" x="442" y="20">calls</text>
    <g class="node node--proc"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">main</text></g>
    <g class="node node--proc"><rect x="245" y="10" width="150" height="40" rx="8" /><text x="320" y="30">handle</text></g>
    <g class="node node--call"><rect x="489" y="10" width="150" height="40" rx="8" /><text x="564" y="30">parse</text></g>
    <text class="edge-label" x="76" y="76">self 10%</text>
    <text class="edge-label" x="76" y="98">children 100%</text>
    <text class="edge-label" x="320" y="76">self 30%</text>
    <text class="edge-label" x="320" y="98">children 90%</text>
    <text class="edge-label" x="564" y="76">self 60%</text>
    <text class="edge-label" x="564" y="98">children 60%</text>
  </svg>
  <figcaption>Self: running this function. Children: anywhere on the stack, itself plus its callees</figcaption>
</figure>

| Column | Counts samples where the function... | Answers |
|---|---|---|
| `Self` | was the one running | which function burns the CPU |
| `Children` | was anywhere on the stack | which code path, including what it calls, is expensive |

The default sort is by `Children`, so `main` and thread start functions float to the top near 100%. Add `--no-children` to see the hot functions first.

## Call graph order

The text report prints each entry's stacks as a tree. The default, **caller** order, starts at the root and walks down to the function that was running:

```
# perf report --stdio
# Children      Self  Command  Shared Object  Symbol
   100.00%    10.00%  app      app            [.] main
            |
            ---main
               |
                --90.00%--handle
                          |
                           --60.00%--parse
```

**Callee** order (`-g callee`) flips it: it starts at the running function and lists who called it, which is handy for asking "how did we get into this hot function?":

```
# perf report --stdio --no-children -g callee
# Overhead  Command  Shared Object  Symbol
    60.00%  app      app            [.] parse
            |
            ---parse
               handle
               main
```

Callee was the default before Linux 4.4, so older guides show it. Either way, a flame graph from [perf script]({{ site.baseurl }}{% link _perf/13-11-samples-and-scripts.md %}) shows the same stacks in one picture.

> **Key idea:** use the TUI to explore and `--stdio` to share. `Self` finds the hot function, `Children` finds the expensive path; `--no-children` and `-g caller|callee` change which one you see first.
