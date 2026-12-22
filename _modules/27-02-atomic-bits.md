---
title: "Atomic bits"
order: 2
level: locking
summary: "set_bit(), test_and_set_bit() and friends: atomic single-bit operations, their non-atomic twins, and bitmaps."
topics: ["set_bit()", "test_and_set_bit()", "bitmap", "find_first_bit()"]
takeaways:
  - "`set_bit()` and friends flip one bit of a word atomically, so CPUs changing different bits don't overwrite each other."
  - "`test_and_set_bit()` returns the old value, so exactly one caller wins and sees the bit clear."
  - "`__set_bit()` is faster but plain; use it only when nobody else can touch the word."
  - "The word is shared, not the bit: mixing `__set_bit()` and `set_bit()` on one word can still lose a bit."
  - "`bitmap_*` functions span many words and are not atomic, and `find_*` returns `size`, not `-1`, when nothing is found."
---

## One bit at a time

Flags are everywhere in the kernel: a page is locked or not, a work item is pending or not, a task needs rescheduling or not. Several CPUs may flip different bits of the same word at once. If each one does `flags |= BIT` the plain way (load the word, change it, store it), they overwrite each other's change.

The bit operations in `include/linux/bitops.h` solve this the same way atomics do: one atomic read-modify-write on the whole word. They work on a bit number and the address of an `unsigned long`.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="With plain flags |= bit, two CPUs each load the word, set their own bit and store it, so one bit is lost. With set_bit the update is one atomic instruction on the word and both bits survive.">
    <defs><marker id="lock-bit-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="180" y="14">plain OR: bit 1 is lost</text>
    <text class="edge-label" x="560" y="14">set_bit(): both survive</text>
    <path class="edge" d="M141 50H201" marker-end="url(#lock-bit-head)" />
    <path class="edge" d="M141 110H201" marker-end="url(#lock-bit-head)" />
    <path class="edge" d="M521 50H561" marker-end="url(#lock-bit-head)" />
    <path class="edge" d="M521 110H561" marker-end="url(#lock-bit-head)" />
    <g class="node node--proc"><rect x="1" y="30" width="140" height="40" rx="8" /><text x="71" y="50">CPU 0: bit 0</text></g>
    <g class="node node--proc"><rect x="1" y="90" width="140" height="40" rx="8" /><text x="71" y="110">CPU 1: bit 1</text></g>
    <g class="node node--muted"><rect x="203" y="30" width="150" height="100" rx="8" /><text x="278" y="80">word = 0b01</text></g>
    <g class="node node--proc"><rect x="381" y="30" width="140" height="40" rx="8" /><text x="451" y="50">CPU 0: bit 0</text></g>
    <g class="node node--proc"><rect x="381" y="90" width="140" height="40" rx="8" /><text x="451" y="110">CPU 1: bit 1</text></g>
    <g class="node node--ok"><rect x="563" y="30" width="150" height="100" rx="8" /><text x="638" y="80">word = 0b11</text></g>
    <text class="edge-label" x="278" y="160">wrong: CPU 1 stored last</text>
    <text class="edge-label" x="638" y="160">right: both are atomic</text>
  </svg>
  <figcaption>Two CPUs setting two different bits of the same word</figcaption>
</figure>

## The operations

| Atomic call | Does |
|---|---|
| `set_bit(nr, addr)` | set the bit |
| `clear_bit(nr, addr)` | clear the bit |
| `change_bit(nr, addr)` | flip the bit |
| `test_bit(nr, addr)` | read the bit |
| `test_and_set_bit(nr, addr)` | set it, **return what it was** |
| `test_and_clear_bit(nr, addr)` | clear it, return what it was |
| `test_and_change_bit(nr, addr)` | flip it, return what it was |
| `test_and_set_bit_lock()`, `clear_bit_unlock()` | acquire and release ordering, for building a bit lock |

The `test_and_` forms are the useful ones. They let exactly one caller *win*. The workqueue code in `kernel/workqueue.c` marks a work item as queued with `test_and_set_bit(WORK_STRUCT_PENDING_BIT, ...)`: if the bit was already set, someone else has queued it and this call does nothing. No lock, and the item is never queued twice.

The ordering rules match the atomics module: `set_bit()` and `clear_bit()` return nothing, so they give no ordering. The ones that return a value are fully ordered, except `test_and_set_bit_lock()`, which is acquire. If you need a barrier around a non-returning one, use `smp_mb__before_atomic()` or `smp_mb__after_atomic()`. `Documentation/atomic_bitops.txt` lists all of it.

## Non-atomic twins

Atomic bit operations are not free. On x86 they use a `lock`-prefixed instruction, which is much slower than an ordinary store because the CPU must own the cache line exclusively. That is why the kernel offers both forms and expects you to choose.

Every atomic bit operation has a twin with two leading underscores: `__set_bit()`, `__clear_bit()`, `__test_and_set_bit()`. The twin is a plain load-modify-store. It is faster, and wrong if two CPUs can touch the same word.

| Use | When |
|---|---|
| `set_bit()` | the word can be changed by another CPU or by an interrupt handler |
| `__set_bit()` | you are the only one who can see the word: setting up a new object, or already under a lock that covers all users of that word |

> **Note:** the word is shared, not the bit. If CPU 0 does `__set_bit(0, &w)` and CPU 1 does `set_bit(1, &w)`, CPU 0's plain store can still erase bit 1. A lock protects the whole word, or you use the atomic form everywhere.

## Bitmaps

A bitmap is an array of `unsigned long` that you treat as a long row of bits. The bit operations accept any bit number, so they work on arrays too.

```c
/* simplified: a 200-bit bitmap */
DECLARE_BITMAP(map, 200);       /* unsigned long map[BITS_TO_LONGS(200)] */

bitmap_zero(map, 200);
set_bit(70, map);               /* word 1 on a 64-bit machine, bit 6 */
if (test_and_clear_bit(70, map))
	pr_info("it was set\n");
```

`DECLARE_BITMAP()` is in `include/linux/types.h`, `BITS_TO_LONGS()` in `include/linux/bitops.h`. The rest of the toolbox:

| Function | Does |
|---|---|
| `find_first_bit(map, size)`, `find_next_bit(map, size, start)` | position of the next set bit, or `size` if none |
| `find_first_zero_bit()`, `find_next_zero_bit()` | the same for clear bits: a free slot allocator |
| `for_each_set_bit(bit, map, size)`, `for_each_clear_bit()` | loop over them |
| `bitmap_weight(map, size)` | how many bits are set |
| `bitmap_zero()`, `bitmap_empty()`, `bitmap_set(map, start, n)` | whole-bitmap operations, **not atomic** |

The `bitmap_*` functions work on many words, so they can't be one atomic step; locking them is your job. The `find_*` functions return `size` when nothing is found, so check against that, not against `-1`.

Bitmaps are everywhere: a `cpumask_t` is a bitmap with one bit per CPU (`include/linux/cpumask_types.h`), and `/sys/devices/system/cpu/online` prints one as a range list like `0-3`. Flag words such as page flags and `thread_info` flags are bit arrays too.

## Try it

A CPU mask is a bitmap, and the kernel prints it as a range list. Read it, then the same bitmap as hexadecimal words:

```
$ cat /sys/devices/system/cpu/online
0-3
$ grep Cpus_allowed: /proc/self/status
Cpus_allowed:	f
```

Hex `f` is `0b1111`: bits 0 to 3 set, the same four CPUs. Each hex digit is four bits, and long masks have commas between 32-bit words. Change the mask of your shell with `taskset` and read it back:

```
$ taskset -p -c 2 $$ >/dev/null; grep Cpus_allowed: /proc/self/status
Cpus_allowed:	4
```

Bit 2 is `0b0100`, which is `4`.

> **Key idea:** `set_bit()` and the `test_and_*` family change one bit of a word atomically, and the winner of a `test_and_set_bit()` is the only caller that sees the old bit clear. The `__` variants and the `bitmap_*` functions are not atomic: use them only when no other CPU can touch the same word.
