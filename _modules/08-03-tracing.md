---
title: "Tracing calls"
order: 3
level: monitoring
summary: "strace and ltrace: watch every system call or library call a program makes."
topics: ["strace", "ltrace", "system calls", "ENOENT"]
takeaways:
  - "Tracers run the program for you, so you can debug one that dies right after it starts."
  - "`strace` prints every system call with arguments and result; skip the library loading and read the last calls."
  - "A call returning `-1` with an error name, such as a missing file, usually explains the failure."
  - "Use `-o file` to keep the trace apart from program errors, `-f` for children, `-p pid` to attach, `-c` to count calls."
  - "`ltrace` traces shared library calls but is less maintained and often shows little, so reach for `strace`."
---

## When to trace

`top` and `lsof` look at processes that are running. If a program dies right after it starts, there is nothing left to look at. Tracers run the program for you and print what it asks for along the way:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 90" role="img" aria-label="A program calls functions in shared libraries such as libc, which ltrace shows. The libraries make system calls to the kernel, which strace shows.">
    <defs><marker id="trace-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 45H288" marker-end="url(#trace-head)" />
    <path class="edge" d="M452 45H588" marker-end="url(#trace-head)" />
    <text class="edge-label" x="220" y="33">library calls</text>
    <text class="edge-label" x="220" y="72">ltrace</text>
    <text class="edge-label" x="520" y="33">system calls</text>
    <text class="edge-label" x="520" y="72">strace</text>
    <g class="node node--proc"><rect x="1" y="25" width="150" height="40" rx="8" /><text x="76" y="45">program</text></g>
    <g class="node node--muted"><rect x="290" y="25" width="160" height="40" rx="8" /><text x="370" y="45">libc etc.</text></g>
    <g class="node node--call"><rect x="590" y="25" width="128" height="40" rx="8" /><text x="654" y="45">kernel</text></g>
  </svg>
  <figcaption>ltrace listens on the first hop, strace on the second</figcaption>
</figure>

Both produce a lot of output. The skill is knowing which few lines matter.

## strace

A **system call** is a request from a process to the kernel, such as "open this file" (see [The kernel]({{ site.baseurl }}{% link _modules/01-03-the-kernel.md %})). `strace` prints each one, with its arguments and result:

```
$ strace cat /dev/null
execve("/usr/bin/cat", ["cat", "/dev/null"], 0x7ffd2c1e0a18 /* 58 vars */) = 0
brk(NULL)                               = 0x55d0c3a4e000
--snip--
openat(AT_FDCWD, "/dev/null", O_RDONLY) = 3
read(3, "", 131072)                     = 0
close(3)                                = 0
exit_group(0)                           = ?
+++ exited with 0 +++
```

How to read it:

1. `execve()` comes first: strace starts right after the shell's `fork()`, so you see the `exec()` that turns the copy into `cat`.
2. Then come many `openat`, `mmap` and `close` calls that load shared libraries. Skip them.
3. Near the end, the real work: open `/dev/null` (the kernel answers with descriptor `3`), read it (`0` bytes, nothing there), close it, exit.

## Reading a failed call

Try a file that doesn't exist, `strace cat not_a_file`, and look for the open:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--2"><code>openat</code><small>system call</small></span>
    <span class="part part--1"><code>(AT_FDCWD, "not_a_file", O_RDONLY)</code><small>arguments</small></span>
    <span class="part part--plain"><code> = -1 </code><small>result</small></span>
    <span class="part part--4"><code>ENOENT</code><small>error</small></span>
  </div>
  <figcaption>-1 means the call failed; ENOENT says why: no such file or directory</figcaption>
</figure>

A missing file is the most common reason a Unix program fails. When the logs say nothing useful, `strace` shows you exactly which path the program tried.

| Option | What it does |
|---|---|
| `-o file` | write the trace to `file` instead of stderr |
| `-f` | also trace child processes |
| `-ff -o name` | one file per process: `name.PID`. Good for daemons that fork |
| `-e trace=openat` | only show some calls, here `openat` (short form `-e openat`; `-e trace=%file` for all file calls) |
| `-p pid` | attach to a process that is already running |
| `-c` | at the end, print a count and time per system call |

> **Note:** strace writes to stderr. `2> file` works too, but then the program's own errors land in the same file; `-o` keeps them apart. Attaching with `-p` to a process you didn't start usually needs root.

## ltrace

`ltrace` does the same for **shared library calls** (`malloc`, `strlen`, `printf`...). There are far more of those than system calls, so filter hard (`-e` picks functions, `-c` counts them). It sees nothing in statically linked programs.

> **Note:** ltrace is less maintained than strace, and on many current distributions it shows little for system programs because of how they are linked. strace is the tool you will actually reach for.

> **Deeper:** how the kernel does this, in Part II: [Crossing over]({{ site.baseurl }}{% link _modules/22-03-crossing-over.md %}).

> **Key idea:** `strace` shows every request a program makes to the kernel. Look for calls that return `-1`: the error name usually explains the failure.
