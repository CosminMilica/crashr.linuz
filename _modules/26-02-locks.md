---
title: "Locks"
order: 2
level: concurrency
summary: "What a lock is, where kernel concurrency comes from (interrupts, softirqs, preemption, sleeping, SMP), and what to ask before you share data."
topics: ["locks", "interrupt-safe", "SMP-safe", "preempt-safe"]
takeaways:
  - "A lock is advisory and protects data, not code: one path that skips it brings the race back, so ask which lock guards each field."
  - "Concurrency has five sources: interrupts, softirqs and tasklets, kernel preemption, sleeping, and SMP."
  - "The first four happen on a single CPU, so \"my machine isn't SMP\" is no reason to skip locking."
  - "Disabling interrupts makes you interrupt-safe but not SMP-safe, so it works on a laptop and breaks on a 64-core server."
  - "Data on the stack, or in an object you haven't published yet, is private and needs no lock."
---

## What a lock is

A **lock** makes a critical region atomic by making everyone else wait. Think of a room with one key. You take the key, go in, and put the key back when you leave. Anyone who arrives while the key is gone waits outside.

Two things to know:

- **A lock is advisory.** Nothing stops code from touching the data without taking the lock. The kernel has no hardware fence around your struct. The rule only works because every code path that touches the data agrees to take the lock first. One path that forgets is a race again.
- **A lock protects data, not code.** Lock a *structure* (the list, the counter, the table), not a *function*. If you ask "which code is locked?" you will miss a second function that touches the same data. Ask "which lock guards this field?" instead. Good kernel code writes the answer next to the data, in a comment above the struct member.

You will meet the actual lock types in the Locking section. A taste, so the rest of this makes sense:

```c
/* simplified: protect the seat counter from the last module */
spin_lock(&shop->lock);        /* take the key: wait if someone has it */
if (shop->seats_left > 0)
	shop->seats_left--;        /* critical region */
spin_unlock(&shop->lock);      /* put the key back */
```

## Where concurrency comes from

Old Unix kernels ran one process at a time inside the kernel, so only interrupts were a worry. Today there are five sources. Know them: each one adds a way for another context to arrive in the middle of your code.

| Source | What happens | Needs a lock between |
|---|---|---|
| **Interrupts** | a hardware interrupt stops whatever runs and runs a handler, at almost any point | your code and the handler |
| **Softirqs and tasklets** | deferred work runs when an interrupt returns, on any CPU, even two copies at once (softirqs) | your code and them; softirq with itself |
| **Kernel preemption** | a task in the kernel is forced off the CPU and another runs ([Preemption]({{ site.baseurl }}{% link _modules/21-06-preemption.md %})) | two tasks on the same CPU |
| **Sleeping** | a task calls something that blocks, the scheduler runs another, which may enter the same code ([Sleep & wake]({{ site.baseurl }}{% link _modules/21-05-sleep-and-wake.md %})) | tasks, even on one CPU |
| **SMP** | two CPUs run kernel code at the very same instant | every context, true parallelism |

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="Five sources of concurrency shown as boxes that all point at one box, the shared data: interrupts, softirqs, preemption, sleeping and other CPUs.">
    <defs><marker id="conc-src-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30C230 30 250 90 290 95" marker-end="url(#conc-src-head)" />
    <path class="edge" d="M171 75C230 75 250 98 290 100" marker-end="url(#conc-src-head)" />
    <path class="edge" d="M171 120C230 120 250 103 290 102" marker-end="url(#conc-src-head)" />
    <path class="edge" d="M171 165C230 165 250 110 290 105" marker-end="url(#conc-src-head)" />
    <path class="edge" d="M550 100H590" marker-end="url(#conc-src-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">interrupt handler</text></g>
    <g class="node node--proc"><rect x="1" y="55" width="170" height="40" rx="8" /><text x="86" y="75">softirq / tasklet</text></g>
    <g class="node node--proc"><rect x="1" y="100" width="170" height="40" rx="8" /><text x="86" y="120">preempting task</text></g>
    <g class="node node--proc"><rect x="1" y="145" width="170" height="40" rx="8" /><text x="86" y="165">task that slept</text></g>
    <g class="node node--call"><rect x="290" y="70" width="260" height="60" rx="8" /><text x="420" y="100">shared data</text></g>
    <g class="node node--ok"><rect x="590" y="70" width="149" height="60" rx="8" /><text x="664" y="100">a lock</text></g>
  </svg>
  <figcaption>Any of these can arrive while you are halfway through an update; the lock makes them queue</figcaption>
</figure>

The first four can happen **on a single CPU**. That is why "I only have one CPU" or "my machine isn't SMP" is not a reason to skip locking. In fact, on a kernel built without `CONFIG_SMP` the spin lock calls shrink to almost nothing, and what remains protects against preemption and interrupts only.

The book describes the era when 2.6 introduced preemption and SMP. Today both are standard: nearly every distribution kernel is SMP, with preemption available at boot (`preempt=` on the command line, see the Preemption module). Write code as if all five sources exist.

## The safe vocabulary

Kernel code often describes data or functions with one of three words:

| Word | Means | Needs |
|---|---|---|
| **interrupt-safe** | can be used while an interrupt handler might also run | interrupts off locally while you hold the lock, if the handler takes it too |
| **SMP-safe** | correct when several CPUs run it at once | a real lock, not just "disable interrupts" |
| **preempt-safe** | correct if the task is forced off the CPU in the middle | a lock, or preemption disabled |

A function can have one property and lack another. Disabling interrupts on your CPU makes you interrupt-safe, but does nothing against another CPU. That is the classic mistake: it works on your laptop in testing, and breaks on a 64-core server.

## What to protect: a checklist

Before you write code that shares data, ask these questions. Better to ask them while designing than to hunt for the bug later.

1. **Is this data global?** Can any other thread reach it, or only me?
2. **Can it be reached from process context and from an interrupt or softirq?**
3. **If I am preempted, could the task that runs next touch it?**
4. **If I sleep here, who else can get in?**
5. **What stops it from being freed under me?** (A reference count, an RCU reader, or the lock itself.)
6. **What happens if two CPUs run this exact function at once?**

If every answer is "no", you need no lock. Data on the stack, or inside an object you just allocated and have not published yet, is private. That is the cheapest and best protection of all.

## Try it

See two of the five sources in your own system. Interrupts arrive on every CPU, and softirqs run on every CPU too (output trimmed, yours has more rows):

```
$ nproc
6
$ head -3 /proc/softirqs | cut -c1-72
                    CPU0       CPU1       CPU2       CPU3       CPU4       CPU5
          HI:          0          0          0          0          0          0
       TIMER:    3902554    3114095    3020107    4789844    2849081    2797042
$ grep -c . /proc/interrupts
33
```

Large counts in several columns are SMP at work: the same handler code can run on all those CPUs at the same time.

> **Key idea:** a lock is a rule everyone must follow, attached to data rather than code. Kernel code is always concurrent, because interrupts, softirqs, preemption, sleeping and other CPUs can each arrive halfway through your update.
