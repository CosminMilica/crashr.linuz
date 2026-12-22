---
title: "Broken stacks"
order: 6
level: applications
summary: "Why profiles show [unknown] frames and one-frame stacks, how to fix symbols and frame pointers, and what modern distributions changed."
topics: ["[unknown]", "frame pointers", "perf-PID.map", "debuginfo"]
takeaways:
  - "`[unknown]` frames mean missing symbols: install debuginfo, or have the JIT runtime write a perf map."
  - "Stacks that stop after a frame or two mean missing frame pointers."
  - "Rebuild with `-fno-omit-frame-pointer`, costing about 1%, or use `perf record --call-graph dwarf`."
  - "A bogus frame can land in an unrelated function and give a believable but wrong name."
  - "BPF tools cannot unwind DWARF and rely on frame pointers; Fedora 38 and Ubuntu 24.04 ship libraries with them."
---

You usually hit these two problems the first time you open a flame graph: functions without names, and stacks that stop after a frame or two.

## Missing symbols

When a profiler can't turn an instruction address into a function name (a **symbol**), it prints the hex address or `[unknown]`. The fix depends on how the code was built and run.

### Compiled binaries (C, C++, Rust...)

Packaged binaries are usually **stripped** (`strip`) to save space, which removes the symbol table.

| Fix | How |
|---|---|
| install the debug symbols | `-dbgsym` packages on Debian and Ubuntu, `dnf debuginfo-install pkg` on Fedora and RHEL |
| fetch them on demand | with `DEBUGINFOD_URLS` set (Fedora and recent Ubuntu set it by default), `perf` and `gdb` download debuginfo from the distribution's **debuginfod** server |
| don't strip | for your own builds, keep symbols or ship them as a separate debuginfo package |

`perf`, BCC and bpftrace all read debuginfo.

### JIT runtimes (Java, Node.js...)

A JIT compiler creates machine code at run time, so its function names exist in no file on disk. The common fix is a **perf map**: the runtime writes `/tmp/perf-PID.map`, a text file of address, size and name, which `perf` and BCC read.

| Runtime | How to get a perf map |
|---|---|
| Java | `jcmd PID Compiler.perfmap` (JDK 17 and later), or the older perf-map-agent |
| Node.js | start with `node --perf-basic-prof` |
| Python 3.12+ | `python -X perf`, or `PYTHONPERFSUPPORT=1` |

Code can move between the profile and the map dump, which gives wrong names (**symbol churn**). Write the map right after profiling. Another route is a profiler that asks the runtime to walk its own stacks, such as async-profiler for Java.

JIT runtimes also contain normal compiled code (`libjvm`, `libc`): those parts need the fixes from the previous table.

## Missing stacks

The second problem is stacks that end too early. An off-CPU stack from a database might look like this:

```
    finish_task_switch.isra.0
    __schedule
    schedule
    futex_wait_queue
    __futex_wait
    futex_wait
    do_futex
    __x64_sys_futex
    do_syscall_64
    entry_SYSCALL_64_after_hwframe
    __futex_abstimed_wait_common
    [unknown]
```

The kernel part is complete, but right after the libc function the walk gives up: the app functions you actually wanted are gone. Sometimes a stack is a single frame, like `send`. In a flame graph, lots of these look like a lawn of thin one-frame stacks along the bottom.

### Why it happens

Most profilers walk the stack by following **frame pointers**: each function saves its caller's frame address in a register (`RBP` on x86-64) and on the stack, forming a chain. Compilers often skip this (`-fomit-frame-pointer`, on by default when optimizing) and use the register for other data. The profiler can't tell: it follows whatever value is there.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 180" role="img" aria-label="With frame pointers, the profiler follows the chain from recv in libc to read_request, handle_conn and main. When libc is built without frame pointers, the chain breaks right after recv and the profiler prints unknown; the rest of the stack is lost.">
    <defs><marker id="stacks-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="350" y="18">everything built with frame pointers</text>
    <path class="edge" d="M152 50H188" marker-end="url(#stacks-head)" />
    <path class="edge" d="M342 50H378" marker-end="url(#stacks-head)" />
    <path class="edge" d="M522 50H558" marker-end="url(#stacks-head)" />
    <g class="node node--proc"><rect x="10" y="30" width="140" height="40" rx="8" /><text x="80" y="50">recv (libc)</text></g>
    <g class="node node--proc"><rect x="190" y="30" width="150" height="40" rx="8" /><text x="265" y="50">read_request</text></g>
    <g class="node node--proc"><rect x="380" y="30" width="140" height="40" rx="8" /><text x="450" y="50">handle_conn</text></g>
    <g class="node node--ok"><rect x="560" y="30" width="130" height="40" rx="8" /><text x="625" y="50">main</text></g>
    <text class="edge-label" x="350" y="113">libc built without them</text>
    <path class="edge" d="M152 145H188" marker-end="url(#stacks-head)" />
    <g class="node node--call"><rect x="10" y="125" width="140" height="40" rx="8" /><text x="80" y="145">recv (libc)</text></g>
    <g class="node node--muted"><rect x="190" y="125" width="150" height="40" rx="8" /><text x="265" y="145">[unknown]</text></g>
    <text class="edge-label" x="520" y="150">rest of the stack lost</text>
  </svg>
  <figcaption>Each arrow follows a saved frame pointer; one function without it breaks the chain</figcaption>
</figure>

If the bogus value matches no symbol you get `[unknown]`. If it happens to land inside some unrelated function, you get a believable but **wrong** name, which is worse.

### Fixes

| Fix | How | Cost |
|---|---|---|
| keep frame pointers in C, C++ | compile with `-fno-omit-frame-pointer` (add `-mno-omit-leaf-frame-pointer` for leaf functions) | usually around 1% |
| keep them in Rust | `RUSTFLAGS="-C force-frame-pointers=yes"` | same |
| Go | nothing to do: Go keeps frame pointers by default | none |
| Java | `java -XX:+PreserveFramePointer` | small |
| walk with DWARF instead | `perf record --call-graph dwarf` copies a chunk of stack per sample and unwinds it later | big `perf.data`, more overhead |
| use LBR | `perf record --call-graph lbr`: hardware branch records, Intel only | limited depth |

The kernel itself unwinds with **ORC**, so kernel stacks are fine. BPF tools (BCC, bpftrace) can't do DWARF unwinding and still rely on frame pointers for user stacks.

## What changed since 2020

The book's main pain point, libc and other system libraries built without frame pointers, has been fixed on some major distributions: **Fedora 38** (2023) and **Ubuntu 24.04 LTS** build their packages with frame pointers by default, glibc included. On those systems, stacks through libc work out of the box, and you only need to fix your own code and its runtimes. Other distributions may still omit them, so check yours before trusting a user stack.

> **Key idea:** `[unknown]` means missing symbols (install debuginfo, or have the JIT write a perf map); short stacks mean missing frame pointers (rebuild with them or use DWARF unwinding). Newer Fedora and Ubuntu releases ship system libraries with frame pointers.
