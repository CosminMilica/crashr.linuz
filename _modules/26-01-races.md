---
title: "Races"
order: 1
level: concurrency
summary: "Why two things touching the same data break it: critical regions, the i++ race step by step, and why even one variable needs more than C."
topics: ["race condition", "critical region", "atomic operations", "i++"]
takeaways:
  - "A race is a decision or update on shared data that another context can change halfway; a critical region must run atomically."
  - "The bug lives between the lines: check-then-update lets two CPUs both see one seat left and both sell it."
  - "Even `i++` is load, add, store, so two CPUs starting at 7 can both write 8, with no crash and no error."
  - "A race needs at least one writer, and it shows only on unlucky timing, which a `printk()` can hide."
  - "A plain `int` is no protection (compiler and CPU reorder); use `atomic_t` for one variable, a lock for several steps."
---

## Two at once

A kernel is the most shared program on the machine. Every process calls into it, interrupts enter it at any moment, and every CPU runs it at the same time. Whenever two of those touch the same data, the result can depend on who is faster. That is a **race condition**.

The code that touches shared data is a **critical region** (or critical section). The goal of this whole section is one rule: **a critical region must run as a unit**. While one context is inside, no other may enter. If that holds, the region is **atomic**: it looks to everyone else as if it happened in one step, or not at all.

## An example that bites

Take a ticket shop. Two CPUs run this at the same moment, with one seat left:

```c
/* simplified: our own example, not kernel code */
if (seats_left > 0) {       /* check */
	seats_left--;           /* use   */
	issue_ticket();
}
```

Each CPU checks, sees 1, and goes on. Both issue a ticket. You sold one seat twice, and `seats_left` is now -1. Nothing here looks wrong when you read it top to bottom. The bug lives *between* the lines.

The check and the update are two steps. A race hides wherever a decision is made on data that can change before you act on it. Bank accounts, free lists, reference counts and "is this slot empty" tests all have this shape.

## One line, three steps

Even `i++` is not one step. The CPU loads the value into a register, adds one, and stores it back. Start with `i = 7` and let two CPUs run `i++` together:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 235" role="img" aria-label="A timeline of six steps. CPU 0 loads 7, CPU 1 loads 7, CPU 0 adds one to get 8, CPU 1 adds one to get 8, CPU 0 stores 8, CPU 1 stores 8. The value of i in memory stays 7 until step 5 and ends as 8 instead of 9, so one increment is lost.">
    <defs><marker id="conc-race-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="167" y="14">1</text>
    <text class="edge-label" x="270" y="14">2</text>
    <text class="edge-label" x="373" y="14">3</text>
    <text class="edge-label" x="476" y="14">4</text>
    <text class="edge-label" x="579" y="14">5</text>
    <text class="edge-label" x="682" y="14">6</text>
    <text class="band-label" x="4" y="55">CPU 0</text>
    <text class="band-label" x="4" y="115">CPU 1</text>
    <text class="band-label" x="4" y="190">memory</text>
    <path class="edge" d="M626 70V168" marker-end="url(#conc-race-head)" />
    <path class="edge" d="M729 130V168" marker-end="url(#conc-race-head)" />
    <g class="node node--proc"><rect x="120" y="30" width="94" height="40" rx="8" /><text x="167" y="50">load 7</text></g>
    <g class="node node--proc"><rect x="326" y="30" width="94" height="40" rx="8" /><text x="373" y="50">add: 8</text></g>
    <g class="node node--proc"><rect x="532" y="30" width="94" height="40" rx="8" /><text x="579" y="50">store 8</text></g>
    <g class="node node--call"><rect x="223" y="90" width="94" height="40" rx="8" /><text x="270" y="110">load 7</text></g>
    <g class="node node--call"><rect x="429" y="90" width="94" height="40" rx="8" /><text x="476" y="110">add: 8</text></g>
    <g class="node node--call"><rect x="635" y="90" width="94" height="40" rx="8" /><text x="682" y="110">store 8</text></g>
    <g class="node node--muted"><rect x="120" y="170" width="94" height="40" rx="8" /><text x="167" y="190">i = 7</text></g>
    <g class="node node--muted"><rect x="223" y="170" width="94" height="40" rx="8" /><text x="270" y="190">i = 7</text></g>
    <g class="node node--muted"><rect x="326" y="170" width="94" height="40" rx="8" /><text x="373" y="190">i = 7</text></g>
    <g class="node node--muted"><rect x="429" y="170" width="94" height="40" rx="8" /><text x="476" y="190">i = 7</text></g>
    <g class="node node--ok"><rect x="532" y="170" width="94" height="40" rx="8" /><text x="579" y="190">i = 8</text></g>
    <g class="node node--call"><rect x="635" y="170" width="94" height="40" rx="8" /><text x="682" y="190">i = 8 !</text></g>
  </svg>
  <figcaption>Two increments, one result: CPU 1 loaded the old value, so its store wipes out CPU 0's work</figcaption>
</figure>

The result is 8, not 9. Nobody crashed and no error was raised. A counter is simply wrong, and it is wrong only on some runs, which is why races are so hard to debug. They need exactly the wrong timing, and adding a `printk()` can change the timing enough to hide them.

> **Note:** a race needs only one write. Two readers never race with each other. A reader racing with a writer can see half an update: a 64-bit value that is half old and half new, or a list with a dangling pointer.

## Why "just use a variable" fails

You may think a single `int` is safe because the CPU handles it as one word. It is not, for three reasons:

| Problem | Why |
|---|---|
| read-modify-write is several steps | the load, add and store above can interleave with another CPU |
| the compiler reorders and caches | it may keep `i` in a register, or move accesses around, because C assumes one thread |
| the CPU reorders too | other CPUs can see your stores in a different order than you wrote them |

For one plain integer there is a cheap fix: the CPU has instructions that do the whole read-modify-write as one indivisible bus operation. On x86 that is the `lock` prefix, as in `lock incl`. The kernel wraps them in `atomic_t` and `atomic_inc()` (see `arch/x86/include/asm/atomic.h`). The Locking section covers them.

Atomics only help when **one variable** is the whole story. The ticket shop needs "check, then change, then hand out a ticket" to be one unit, and no single instruction does that. For a region that spans several steps or several variables you need a lock, which the next module introduces.

## Try it

You can race in user space. Two shell loops add 1 to a number in a file, 500 times each, with no protection. Then the same with `flock`, which makes the read-modify-write a critical region:

```
$ cd $(mktemp -d); echo 0 > count
$ inc() { for i in $(seq 500); do n=$(cat count); echo $((n+1)) > count; done; }
$ inc & inc & wait; echo "no lock:    $(cat count)"
no lock:    27
$ echo 0 > count
$ incl() { for i in $(seq 500); do flock count.lock sh -c 'n=$(cat count); echo $((n+1)) > count'; done; }
$ incl & incl & wait; echo "with flock: $(cat count)"
with flock: 1000
```

The first number is far below 1000 and different every run. Here the file is emptied by `echo >` for a moment, so a reader may see nothing and count from 1, which loses even more than the `i++` race. The second is always 1000. `flock` is a lock a kernel provides: the next modules are about what lies behind it.

> **Key idea:** a race is a decision or update made on data another context can change halfway. Make the critical region atomic: one instruction if it is a single variable, a lock if it is anything more.
