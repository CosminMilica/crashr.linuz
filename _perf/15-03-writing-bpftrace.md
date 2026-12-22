---
title: "Writing bpftrace"
order: 3
level: bpf
summary: "The bpftrace language step by step: probes, filters, actions, the three kinds of variables, map functions, and a latency tool in a dozen lines."
topics: ["probes", "@maps", "$vars", "hist()"]
takeaways:
  - "A program is probes plus an optional filter plus an action; `bpftrace -l 'kprobe:vfs_*'` tests a wildcard first."
  - "Variables: built-ins like `pid` and `comm`, scratch `$x` per block, and global maps `@x` shared across probes."
  - "Time a function by storing `@start[tid] = nsecs` on entry and subtracting on exit, then `delete` the key."
  - "Filter the exit probe with `/@start[tid]/`, or calls already in flight produce a bogus huge value."
  - "`count()`, `sum()` and `hist()` summarize in the kernel; name maps after their unit, like `@usecs`."
---

## The goal

By the end of this module you can read and change this tool. It measures how long the kernel function `vfs_read()` takes and prints a histogram in microseconds:

```
#!/usr/bin/bpftrace
// vfsread.bt: vfs_read() latency in microseconds

fentry:vfs_read
{
	@start[tid] = nsecs;
}

fexit:vfs_read
/@start[tid]/
{
	$us = (nsecs - @start[tid]) / 1000;
	@usecs = hist($us);
	delete(@start[tid]);
}
```

The book writes it with `kprobe`/`kretprobe`. With BTF, `fentry`/`fexit` do the same job at lower cost; the rest is identical.

## Running a program

| Command | What it does |
|---|---|
| `bpftrace -e 'program'` | runs a **one-liner** |
| `bpftrace file.bt` | runs a program file (`.bt` is only a convention) |
| `./file.bt` | the same, after `chmod a+x file.bt`, thanks to the `#!/usr/bin/bpftrace` first line |
| `bpftrace -c 'cmd' file.bt` | starts `cmd`, traces until it exits; `cpid` holds its PID |
| `bpftrace -p PID file.bt` | limits probes to one process |
| `bpftrace file.bt 10 eth0` | passes positional arguments, read as `$1`, `$2` (`str($2)` for text) |
| `bpftrace -f json -e '...'` | JSON output, for scripts |

A program runs until `Ctrl-C` or until it calls `exit()`. It must run as root: use `sudo ./file.bt` (see [sudo]({{ site.baseurl }}{% link _modules/02-20-sudo.md %})).

## Program structure

A program is a list of probes, each with an action block, and an optional filter in between:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>probe1,probe2</code><small>when</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>/filter/</code><small>only if</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>{ action; action }</code><small>do</small></span>
  </div>
  <figcaption>Same shape as <code>/pattern/ { action }</code> in awk. Blocks run whenever their probe fires and the filter is true</figcaption>
</figure>

| Part | Rules |
|---|---|
| probe | `type:identifier[:identifier...]`, e.g. `kprobe:vfs_read` (kernel function) or `uprobe:/bin/bash:readline` (binary and function) |
| several probes | separate with commas to share one action |
| `BEGIN`, `END` | fire when the program starts and ends, like in awk (the newest docs spell them `begin`/`end`; both work) |
| wildcards | `kprobe:vfs_*` matches every kernel function starting with `vfs_` |
| filter | a Boolean test: `/pid == 123/`, `/pid > 100 && pid < 1000/`. `/pid/` alone means "not zero" |
| actions | statements separated by `;` (the last `;` is optional) |
| comments | `// to end of line` and `/* block */` |

Test a wildcard before you trace with it, and quote it so the shell leaves it alone:

```
# bpftrace -l 'kprobe:vfs_*'
kprobe:vfs_clone_file_range
kprobe:vfs_copy_file_range
kprobe:vfs_create
[...]
# bpftrace -l 'kprobe:vfs_*' | wc -l
76
```

> **Note:** every matched probe costs something, and attaching thousands is slow. bpftrace refuses more than `BPFTRACE_MAX_PROBES` probes at once (1,024 in current versions; the book says 512).

## Hello, world

```
# bpftrace -e 'BEGIN { printf("Hello, World!\n"); }'
Attached 1 probe
Hello, World!
^C
```

As a file, spread over lines for readability:

```
#!/usr/bin/bpftrace

BEGIN
{
	printf("Hello, World!\n");
}
```

Three functions you will use constantly:

| Function | Does |
|---|---|
| `printf(fmt, ...)` | formatted output, as in C |
| `str(ptr)` | reads a NUL-terminated string from a `char *` |
| `exit()` | ends the program, printing maps as usual |

`system("cmd")` runs a shell command, but only with `--unsafe`: it can do anything.

## Variables

There are three kinds, told apart by their prefix:

| Kind | Looks like | Scope | Example |
|---|---|---|---|
| built-in | no prefix | read-only facts about the current event | `pid`, `tid`, `comm`, `nsecs`, `cpu`, `curtask` |
| scratch | `$name` | only inside the action block that set it | `$x = 1; $s = "hello";` |
| map | `@name` | global: shared by all probes, kept between events | `@start[tid] = nsecs;` |

- A scratch variable gets its type on first assignment: `$t = (struct task_struct *)curtask;` makes a typed pointer you can follow with `$t->pid`. Using one before setting it is an error, which catches typos.
- A map can have **keys**, which makes it a hash table: `@start[tid]` gives each thread its own slot, so threads don't overwrite each other's timestamps. Several keys are fine: `@path[pid, $fd] = str(arg0);`.
- A map read before anything was stored in it gives 0.

## Map functions

Assign a map from a special function and it becomes a summary, built in the kernel:

| Statement | Keeps | Prints |
|---|---|---|
| `@x = count();` | number of events (one counter per CPU, exact) | the count |
| `@x++;` | the same as a plain integer, shared by all CPUs | the count, maybe slightly low under heavy concurrency |
| `@y = sum($x);` | the total | the total |
| `@z = hist($x);` | power-of-two buckets | the histogram with ASCII bars |

Other functions act on the map itself: `print(@x)` prints it now (useful in an `interval` probe), `delete(@start[tid])` removes one key, `clear(@x)` removes all. You rarely need `print()`: when bpftrace ends, it prints every map that is not empty.

Name maps after their unit (`@usecs`, `@bytes`, `@latency_ns`): the name is printed above the output, so it documents itself.

## Timing vfs_read()

Now the goal program reads easily. Two probes share one map:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 250" role="img" aria-label="When vfs_read starts, the fentry probe saves the current time in the map @start keyed by thread ID. The function runs. When it returns, the fexit probe looks up the same thread's start time, subtracts it from the current time, adds the result to the @usecs histogram and deletes the key.">
    <defs><marker id="bt-time-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 30H258" marker-end="url(#bt-time-head)" />
    <path class="edge" d="M461 30H518" marker-end="url(#bt-time-head)" />
    <path class="edge" d="M101 50V108" marker-end="url(#bt-time-head)" />
    <path class="edge" d="M619 50V108" marker-end="url(#bt-time-head)" />
    <path class="edge" d="M201 130H518" marker-end="url(#bt-time-head)" />
    <path class="edge" d="M619 150V198" marker-end="url(#bt-time-head)" />
    <text class="edge-label" x="155" y="84">save nsecs</text>
    <text class="edge-label" x="360" y="120">same tid</text>
    <text class="edge-label" x="545" y="84">return</text>
    <text class="edge-label" x="555" y="180">add</text>
    <g class="node node--call"><rect x="1" y="10" width="200" height="40" rx="8" /><text x="101" y="30">fentry:vfs_read</text></g>
    <g class="node node--muted"><rect x="260" y="10" width="200" height="40" rx="8" /><text x="360" y="30">vfs_read runs</text></g>
    <g class="node node--call"><rect x="520" y="10" width="198" height="40" rx="8" /><text x="619" y="30">fexit:vfs_read</text></g>
    <g class="node node--ok"><rect x="1" y="110" width="200" height="40" rx="8" /><text x="101" y="130">@start[tid]</text></g>
    <g class="node node--proc"><rect x="520" y="110" width="198" height="40" rx="8" /><text x="619" y="130">nsecs - start</text></g>
    <g class="node node--ok"><rect x="520" y="200" width="198" height="40" rx="8" /><text x="619" y="220">@usecs = hist()</text></g>
  </svg>
  <figcaption>The entry probe stamps the time, the return probe measures, then <code>delete()</code> frees the slot</figcaption>
</figure>

1. `fentry:vfs_read` stores the time in `@start`, keyed by thread ID.
2. `fexit:vfs_read` runs only if `/@start[tid]/` is set. Without that filter, a call already in progress when tracing started would compute `now - 0`: a bogus huge value.
3. It turns the difference into microseconds in `$us`, adds it to the `@usecs` histogram and deletes the key so the map doesn't grow.

```
# ./vfsread.bt
Attached 2 probes
^C

@usecs:
[0]                 3842 |@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@|
[1]                 1299 |@@@@@@@@@@@@@@@@@                                   |
[2, 4)               790 |@@@@@@@@@@                                          |
[4, 8)               944 |@@@@@@@@@@@@                                        |
[8, 16)              417 |@@@@@                                               |
[16, 32)             124 |@                                                   |
[32, 64)              39 |                                                    |
[64, 128)             17 |                                                    |
[128, 256)             7 |                                                    |
[256, 512)             3 |                                                    |
[512, 1K)              2 |                                                    |
```

Most reads finish in under 16 µs: they come from the page cache. The thin tail past 100 µs is probably reads that went to disk or waited on a pipe or socket.

> **Note:** recent bpftrace versions print `WARNING` lines about signed and unsigned arithmetic for code like `(nsecs - @start[tid]) / 1000`, even in the tools they ship. The program still runs. `delete(@start, tid)` is the newest spelling of `delete(@start[tid])`; older versions (such as 0.20 in Ubuntu 24.04) only know the second.

## Make it yours

Fixed tools like `iostat` show what their author chose. Here you change one line and get a new tool. One histogram per process:

```
	@usecs[pid, comm] = hist($us);
```

Other easy changes: filter on one process (`/@start[tid] && comm == "postgres"/`), count slow calls only (`if ($us > 1000) { @slow[comm] = count(); }`), or add another probe and key by its data. The File systems section breaks `vfs_read()` latency down by file system type this way.

> **Key idea:** a bpftrace program is probes, filters and actions. Store per-thread state in `@map[tid]`, do the math in `$scratch` variables, and summarize with `count()`, `sum()` and `hist()`, so only the summary leaves the kernel.
