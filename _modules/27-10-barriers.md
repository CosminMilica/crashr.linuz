---
title: "Barriers"
order: 10
level: locking
summary: "Why the compiler and the CPU reorder memory accesses, and the tools that stop it: READ_ONCE, WRITE_ONCE, barrier(), smp_mb(), acquire and release."
topics: ["memory barriers", "READ_ONCE", "smp_mb", "acquire/release"]
takeaways:
  - "Both the compiler and the CPU reorder memory accesses; one thread never notices, two CPUs sharing data do."
  - "`READ_ONCE()`, `WRITE_ONCE()` and `barrier()` constrain the compiler; `smp_mb()`, `smp_rmb()` and `smp_wmb()` constrain the CPU."
  - "Barriers work in pairs: `smp_store_release()` on the writer with `smp_load_acquire()` on the reader."
  - "Locks are acquire and release, so data under a lock needs no extra barriers."
  - "A missing barrier that works on x86 is still a bug; arm64 shows it first."
---

## Code does not run in the order you wrote it

Locks and atomics hide a hard fact: **the order of your loads and stores is not the order other CPUs see them.** Two different things reorder them:

| Who | How |
|---|---|
| the **compiler** | moves, merges, splits or drops accesses, if one thread alone would not notice |
| the **CPU** | store buffers and caches let a later load complete before an earlier store; other CPUs may see writes in a different order than they were made |

A single thread never notices either. Two CPUs sharing data without a lock do. The classic case, with `x` and `y` both 0 at the start:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 180" role="img" aria-label="CPU 0 stores 1 to x and then reads y. CPU 1 stores 1 to y and then reads x. Because each store waits in a store buffer, both reads can return 0, which no ordering of the four instructions in program order could produce.">
    <defs><marker id="bar-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="110" y="18">CPU 0</text>
    <text class="edge-label" x="630" y="18">CPU 1</text>
    <path class="edge" d="M110 66V88" marker-end="url(#bar-head)" />
    <path class="edge" d="M630 66V88" marker-end="url(#bar-head)" />
    <g class="node node--proc"><rect x="20" y="28" width="180" height="38" rx="8" /><text x="110" y="47">x = 1</text></g>
    <g class="node node--call"><rect x="20" y="90" width="180" height="38" rx="8" /><text x="110" y="109">r0 = y</text></g>
    <g class="node node--proc"><rect x="540" y="28" width="180" height="38" rx="8" /><text x="630" y="47">y = 1</text></g>
    <g class="node node--call"><rect x="540" y="90" width="180" height="38" rx="8" /><text x="630" y="109">r1 = x</text></g>
    <g class="node node--muted"><rect x="250" y="55" width="240" height="60" rx="8" /><text x="370" y="75">r0 == 0 and r1 == 0</text><text x="370" y="95">is possible!</text></g>
    <text class="edge-label" x="370" y="160">each store may still sit in the CPU's store buffer when the other CPU reads</text>
  </svg>
  <figcaption>The store-buffer case, with no barrier: both reads can see the old value</figcaption>
</figure>

An `smp_mb()` between the store and the load on each side rules that outcome out.

## Stop the compiler

| Tool | What it does |
|---|---|
| `READ_ONCE(x)` / `WRITE_ONCE(x, v)` | exactly one access, not split, merged or repeated (`include/asm-generic/rwonce.h`) |
| `barrier()` | a compiler-only fence: no access moves across it (`include/linux/compiler.h`); it generates no instruction |

Without `READ_ONCE()`, `while (!flag) ;` may compile to a loop that reads `flag` once and spins forever. Mark every shared variable that is accessed without a lock. This also documents the race for the reader of the code, and for the data-race detector KCSAN.

## Stop the CPU

| Call | Orders |
|---|---|
| `smp_mb()` | all earlier loads and stores before all later ones (full) |
| `smp_rmb()` | earlier loads before later loads |
| `smp_wmb()` | earlier stores before later stores |
| `smp_store_release(p, v)` | the store happens after every access written before it |
| `smp_load_acquire(p)` | every access written after it happens after the load |
| `smp_mb__before_atomic()`, `smp_mb__after_atomic()` | full barrier around atomic RMW operations that do not imply one |

(`include/asm-generic/barrier.h`, with a per-architecture override in `arch/*/include/asm/barrier.h`.) The `smp_` versions cost nothing on a uniprocessor build, where they become `barrier()`. The versions without the prefix, `mb()`, `rmb()` and `wmb()`, order accesses against *devices* too and are for drivers; you rarely write them.

The book lists `read_barrier_depends()`. **It no longer exists.** It protected "load a pointer, then load through it" on the DEC Alpha, the only CPU that could break that order. `READ_ONCE()` now includes that ordering, so the macro was removed (see `Documentation/memory-barriers.txt`).

## Pairing barriers: the pattern

A barrier on one side means nothing alone. They come in **pairs**:

```c
/* simplified: publish data, then a flag */
/* CPU 0 (writer) */
data = 42;
smp_store_release(&ready, 1);      /* data is visible before ready */

/* CPU 1 (reader) */
if (smp_load_acquire(&ready))      /* after this, data is visible */
	use(data);                 /* guaranteed to read 42 */
```

Acquire/release says the same as `smp_wmb()` on the writer and `smp_rmb()` on the reader, in one operation and with the intent in the name. Locks use the same idea: taking a lock is an acquire, releasing it is a release, which is why data protected by a lock needs no extra barriers.

| CPU | Reordering | Result |
|---|---|---|
| x86-64 | loads stay in order, stores stay in order; only a store followed by a load can swap | `smp_rmb()` and `smp_wmb()` are just `barrier()`; `smp_mb()` is a locked instruction |
| arm64 | almost anything can swap | all three are real `dmb` instructions; a missing barrier shows up here first |

> **Note:** code that works on x86 with a missing barrier is still a bug. It breaks on arm64, and on x86 when the compiler decides differently.

## The memory model

You do not have to reason from CPU manuals. The kernel has a formal **Linux-kernel memory model** (`tools/memory-model/`): the rules, written in the `herd7` language (`linux-kernel.cat`), plus a library of small *litmus tests* (`litmus-tests/`) such as the store-buffer test above, `SB+fencembonceonces.litmus`. A tool enumerates every allowed outcome of such a test, so "is this barrier enough?" gets a machine answer. `Documentation/memory-barriers.txt` is the long human-written companion.

## Try it

See which of the two examples your CPU type needs:

```
$ uname -m
x86_64
```

The model and tests are plain files in the source tree. List the pairs of barrier tests (in your lab VM or a source checkout, see [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})):

```
$ ls tools/memory-model/litmus-tests | grep -E '^(MP|SB)\+' | head -4
MP+fencewmbonceonce+fencermbonceonce.litmus
MP+onceassign+derefonce.litmus
MP+polockmbonce+poacquiresilsil.litmus
MP+polockonce+poacquiresilsil.litmus
```

If you install `herd7`, you can check one: `cd tools/memory-model && herd7 -conf linux-kernel.cfg litmus-tests/SB+fencembonceonces.litmus` ends with `Never` (the both-zero outcome cannot happen with `smp_mb()`).

> **Key idea:** the compiler and the CPU both reorder memory accesses. `READ_ONCE`/`WRITE_ONCE` and `barrier()` constrain the compiler; `smp_*mb()` and acquire/release constrain the CPU. Barriers work in pairs, and `smp_store_release()` with `smp_load_acquire()` is the clearest pair.
