---
title: "Deadlocks"
order: 3
level: concurrency
summary: "Locks bring a new bug: waiting forever. Self-deadlock, the ABBA embrace, the rules that avoid it, and how lockdep proves your locking correct while running."
topics: ["deadlock", "lock ordering", "lockdep", "CONFIG_PROVE_LOCKING"]
takeaways:
  - "A deadlock is a cycle of waiting: tasks stop in `D` or spin at 100% CPU and only a reboot fixes it."
  - "Linux locks aren't recursive, so taking a held lock hangs; a handler taking a lock held on the same CPU does the same."
  - "ABBA: one task takes A then B while another takes B then A; the cure is one fixed lock order, written down."
  - "Don't call code you don't control while holding a lock, since a callback into your code can deadlock."
  - "lockdep (`CONFIG_PROVE_LOCKING`) learns lock order by class and warns on the first bad order, before any deadlock happens."
---

## Waiting forever

Locks fix races and create a new bug. A **deadlock** is a state where every context waits for something that only another waiting context can give. Nobody can move. The machine does not crash: the tasks just stop, in state `D` or spinning at 100% CPU, and the only fix is a reboot.

There are two basic shapes.

## Self-deadlock

The simplest: you take a lock you already hold.

```c
/* simplified: our own example */
spin_lock(&shop->lock);
spin_lock(&shop->lock);   /* waits for itself: forever */
```

Linux locks are **not recursive**: they do not count how many times the same task took them. The second call waits for a release that can only come from the code that is now stuck waiting.

It rarely looks that obvious. The usual way to do it by accident is a function that takes the lock and calls another function that takes the same lock. Another way is an interrupt handler that takes a lock your code already holds, **on the same CPU**: the handler spins, waiting for code that cannot run until the handler returns. That is why a lock shared with an interrupt handler needs interrupts switched off while you hold it (for instance `spin_lock_irqsave()`; the Locking section shows the family).

## The deadly embrace (ABBA)

With two locks, A and B, two tasks can each hold one and want the other:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 215" role="img" aria-label="A cycle of four boxes. Task 0, which holds lock A, wants lock B. Lock B is held by task 1. Task 1, which holds B, wants lock A. Lock A is held by task 0.">
    <defs><marker id="conc-abba-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M301 42H438" marker-end="url(#conc-abba-head)" />
    <path class="edge" d="M590 64V148" marker-end="url(#conc-abba-head)" />
    <path class="edge" d="M438 172H301" marker-end="url(#conc-abba-head)" />
    <path class="edge" d="M150 148V64" marker-end="url(#conc-abba-head)" />
    <text class="edge-label" x="370" y="32">wants</text>
    <text class="edge-label" x="636" y="108">held by</text>
    <text class="edge-label" x="370" y="162">wants</text>
    <text class="edge-label" x="104" y="108">held by</text>
    <g class="node node--proc"><rect x="40" y="20" width="260" height="44" rx="8" /><text x="170" y="42">task 0: holds A</text></g>
    <g class="node node--call"><rect x="440" y="20" width="298" height="44" rx="8" /><text x="590" y="42">lock B</text></g>
    <g class="node node--proc"><rect x="440" y="150" width="298" height="44" rx="8" /><text x="590" y="172">task 1: holds B</text></g>
    <g class="node node--call"><rect x="40" y="150" width="260" height="44" rx="8" /><text x="170" y="172">lock A</text></g>
  </svg>
  <figcaption>A cycle in the "wants" and "held by" arrows is a deadlock: nobody in it can ever proceed</figcaption>
</figure>

In code, it is just two functions that nest the locks in a different order:

```c
/* simplified: task 0 */          /* simplified: task 1 */
spin_lock(&a);                    spin_lock(&b);
spin_lock(&b);   /* waits */      spin_lock(&a);   /* waits */
```

Run them alone and they work. Run them together, with the unlucky timing, and they freeze. It is a race for a bug that does not corrupt data but hangs the machine. The more locks, the longer the possible cycle: A wants B, B wants C, C wants A.

## Rules that avoid it

1. **Lock in a fixed order.** If any code takes A then B, all code takes A then B. Never B then A. That alone makes every cycle impossible, because arrows would have to go both ways.
2. **Write the order down.** The kernel documents orders in comments at the top of a file. The classic one is in `mm/filemap.c`, a long indented list where each lock is taken before the ones below it. If you add a lock, add it to the list.
3. **Release in reverse order.** It is not required for correctness, but it keeps the code easy to check.
4. **Never take the same lock twice**, and never call out to code you do not control while holding a lock. A callback that comes back into your code deadlocks.
5. **Keep it simple.** Fewer locks, held shorter, with no nesting where you can avoid it, are easier to reason about than a clever scheme.

## lockdep: a prover, not a log

Rules are nice, but people forget them, and a deadlock needs unlucky timing. The book does not cover the kernel's answer: **lockdep**, a validator in `kernel/locking/lockdep.c` (design notes in `Documentation/locking/lockdep-design.rst`).

Lockdep does not wait for a deadlock. It watches every lock taken and released, and builds a graph. Two ideas make it strong:

- It tracks lock **classes**, not instances. All `shop->lock` of all shops are one class. The graph stays small, and a bug is found the first time *any* instance runs the code.
- It records the **order** classes were taken in and the **context** (process, softirq, hardirq) each was used in. If one class is ever taken in both orders, or taken in an interrupt and also taken with interrupts on, it complains *right then*, even if the deadlock never happened.

So one boot that runs both code paths, even on different days and different CPUs, is enough to find ABBA. You turn it on with `CONFIG_PROVE_LOCKING`, which selects `LOCKDEP`. It costs a lot of time and memory, so it is for development and test kernels, never production ones. A report looks like this (written by hand for our ABBA example; real ones also list stack traces):

```
======================================================
WARNING: possible circular locking dependency detected
7.4.0 #1 Not tainted
------------------------------------------------------
shop-test/1234 is trying to acquire lock:
ffff88810a3c2040 (&shop->stock_lock){+.+.}-{3:3}, at: restock+0x2b/0x60 [shop]

but task is already holding lock:
ffff88810a3c2000 (&shop->price_lock){+.+.}-{3:3}, at: restock+0x1f/0x60 [shop]

 Possible unsafe locking scenario:

       CPU0                    CPU1
       ----                    ----
  lock(&shop->price_lock);
                               lock(&shop->stock_lock);
                               lock(&shop->price_lock);
  lock(&shop->stock_lock);

 *** DEADLOCK ***
```

Read it top to bottom. The first lock is what you are taking now, the second is what you hold, and the box at the bottom is the two-CPU story that ends badly. Other titles you will see from the same source: `possible recursive locking detected` (self-deadlock) and `inconsistent lock state` (a lock used in an interrupt and with interrupts on).

Lockdep also lets you state a rule in code, which then checks itself on debug kernels:

```c
/* simplified: a helper that must be called with the lock held */
static void restock(struct shop *shop)
{
	lockdep_assert_held(&shop->lock);   /* warns if the caller forgot */
	shop->seats_left++;
}
```

It costs nothing on a normal kernel, and documents the rule better than a comment. `lockdep_assert_held()` is in `include/linux/lockdep.h`.

## Try it

A normal distribution kernel has no lockdep. Check, and say what you see on a debug kernel:

```
$ grep -c . /proc/lockdep
grep: /proc/lockdep: No such file or directory
$ cat /proc/lockdep_stats | head -3
cat: /proc/lockdep_stats: No such file or directory
```

Both files exist only with lockdep built in. In your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})), build a kernel with `CONFIG_PROVE_LOCKING=y` and look again. The output below is typical of a booted debug kernel:

```
$ head -3 /proc/lockdep_stats
 lock-classes:                         2134 [max: 8192]
 direct dependencies:                 16410 [max: 32768]
 indirect dependencies:               81222
$ grep -c . /proc/lockdep
2134
```

If lockdep ever finds a problem during boot, it prints the report in `dmesg`, then turns itself off, so look at the first one.

> **Key idea:** a deadlock is a cycle of waiting. Break it with one global lock order and no double acquires, and let lockdep prove it for you: it learns the order from one run and warns before the unlucky timing ever happens.
