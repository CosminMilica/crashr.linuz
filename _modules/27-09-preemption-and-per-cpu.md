---
title: "Preemption & per-CPU"
order: 9
level: locking
summary: "Data that needs no lock because only one CPU touches it: per-CPU variables, the preemption rules they need, and local_lock_t for PREEMPT_RT."
topics: ["preempt_disable", "per-CPU", "this_cpu_inc", "local_lock"]
takeaways:
  - "A per-CPU variable gives each CPU its own copy, so it needs no lock, no atomic and no cache line bouncing."
  - "`this_cpu_inc()` works on this CPU's copy in one step; `per_cpu(var, cpu)` reads another CPU's copy."
  - "Multi-step access needs the task to stay on its CPU: `preempt_disable()`, `get_cpu()`, nested and paired."
  - "Never sleep with preemption off, and remember an interrupt can still touch the data."
  - "`local_lock_t` names what `preempt_disable()` protects, so the same code works on PREEMPT_RT."
---

## The best lock is no lock

Every lock in the earlier modules exists because two CPUs may touch the same data. If you give each CPU **its own copy**, they never meet. That is a **per-CPU variable**: an array of copies, one per CPU, where each CPU uses only its own. Counters, free lists and caches are the typical case: each CPU updates its copy, and a reader that wants the total adds them up.

Per-CPU data has no lock, no atomic instruction, and no cache line bouncing between CPUs. Only one hazard is left: *your own* CPU. If the scheduler moves your task to another CPU in the middle of a sequence, you end up using the wrong copy. And a task that preempts you on the same CPU may touch the same copy.

## Defining and using per-CPU variables

The macros are in `include/linux/percpu-defs.h`:

```c
/* simplified */
DEFINE_PER_CPU(unsigned long, my_events);       /* one copy per CPU */

this_cpu_inc(my_events);                        /* this CPU's copy, safe against preemption */

unsigned long total = 0;
int cpu;
for_each_possible_cpu(cpu)
	total += per_cpu(my_events, cpu);       /* a specific CPU's copy */
```

| Macro | Use |
|---|---|
| `DEFINE_PER_CPU(type, name)` | define the variable (`DECLARE_PER_CPU` in a header) |
| `this_cpu_read()`, `this_cpu_write()`, `this_cpu_add()`, `this_cpu_inc()` | operate on the current CPU's copy in one step. On x86 each is a single instruction with a segment prefix, so it can't be torn by a preemption or an interrupt |
| `this_cpu_ptr(&var)`, `per_cpu_ptr(ptr, cpu)` | get a pointer to this CPU's, or another CPU's, copy |
| `per_cpu(var, cpu)` | read another CPU's copy (racy, fine for statistics) |
| `get_cpu_var(var)` / `put_cpu_var(var)` | old style: disable preemption and give the lvalue |
| `__this_cpu_*()` | faster form for callers that already have preemption (or interrupts) disabled. Checked with `CONFIG_DEBUG_PREEMPT` |

Dynamic ones come from `alloc_percpu()` and are freed by `free_percpu()` (`include/linux/percpu.h`). The book calls the whole feature "per-CPU data"; the idea is the same, but the `this_cpu_*` family did not exist in 2010 and today most code uses it instead of `get_cpu_var()`.

## Turning preemption off

The kernel can preempt a task almost anywhere (see [Preemption]({{ site.baseurl }}{% link _modules/21-06-preemption.md %})). A multi-step access to a per-CPU variable needs the task to stay on its CPU, and not to be replaced by another task on it. The tool is a counter in `preempt_count` (`include/linux/preempt.h`):

| Call | Effect |
|---|---|
| `preempt_disable()` | add 1 to the count; the task cannot be preempted off this CPU |
| `preempt_enable()` | subtract 1; if it reaches 0 and a reschedule is pending, switch now |
| `get_cpu()` / `put_cpu()` | `preempt_disable()` + return the CPU number, and the matching enable (`include/linux/smp.h`) |
| `preemptible()` | true if preemption is currently allowed |

The calls nest: two disables need two enables. A task with preemption off must not sleep, because sleeping *is* a reschedule.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="Without protection, a task reads the per-CPU counter on CPU 0, is moved to CPU 1, and writes its update to CPU 1's copy, so CPU 0's copy is wrong. With preempt_disable, the task stays on CPU 0 for the whole read and write.">
    <defs><marker id="pre-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="76" y="20">no protection</text>
    <path class="edge" d="M151 55H181" marker-end="url(#pre-head)" />
    <path class="edge" d="M383 55H413" marker-end="url(#pre-head)" />
    <path class="edge" d="M595 55H627" marker-end="url(#pre-head)" />
    <g class="node node--proc"><rect x="1" y="35" width="150" height="40" rx="8" /><text x="76" y="55">read copy CPU0</text></g>
    <g class="node node--call"><rect x="183" y="35" width="200" height="40" rx="8" /><text x="283" y="55">task moved to CPU1</text></g>
    <g class="node node--proc"><rect x="415" y="35" width="180" height="40" rx="8" /><text x="505" y="55">write copy CPU1</text></g>
    <g class="node node--muted"><rect x="627" y="35" width="112" height="40" rx="8" /><text x="683" y="55">wrong</text></g>
    <text class="edge-label" x="136" y="110">preempt_disable()</text>
    <path class="edge" d="M211 145H261" marker-end="url(#pre-head)" />
    <path class="edge" d="M441 145H491" marker-end="url(#pre-head)" />
    <g class="node node--proc"><rect x="61" y="125" width="150" height="40" rx="8" /><text x="136" y="145">read copy CPU0</text></g>
    <g class="node node--ok"><rect x="263" y="125" width="178" height="40" rx="8" /><text x="352" y="145">stays on CPU0</text></g>
    <g class="node node--proc"><rect x="493" y="125" width="178" height="40" rx="8" /><text x="582" y="145">write copy CPU0</text></g>
  </svg>
  <figcaption>The window between the read and the write is the whole problem</figcaption>
</figure>

## local_lock_t and PREEMPT_RT

`preempt_disable()` is a blunt tool: it says nothing about *what* it protects, and lockdep cannot check it. Newer kernels give it a name: a **`local_lock_t`** next to the per-CPU data (`include/linux/local_lock.h`):

```c
/* simplified */
struct stats { local_lock_t lock; u64 n; };
static DEFINE_PER_CPU(struct stats, stats) = { .lock = INIT_LOCAL_LOCK(lock) };

local_lock(&stats.lock);
this_cpu_ptr(&stats)->n++;
local_unlock(&stats.lock);
```

| Kernel | What `local_lock()` does |
|---|---|
| normal | `preempt_disable()` (plus a lockdep annotation) |
| `CONFIG_PREEMPT_RT` | `migrate_disable()` and a real per-CPU `spinlock_t`, which can sleep and be preempted |

On `PREEMPT_RT` almost nothing disables preemption, so the old "disable preemption means exclusive" trick would break latency. A `local_lock_t` states the intent, so one source works for both. `migrate_disable()` pins the task to its CPU but allows preemption by *other* tasks: that is why the lock is needed too.

> **Note:** `preempt_disable()` protects only against other tasks on the same CPU. An interrupt handler can still run. If an interrupt touches the same data, disable interrupts too (`local_irq_save()`, or `local_lock_irqsave()`).

## Try it

Each CPU counts its own interrupts. `/proc/interrupts` is a per-CPU table, with one column per CPU:

```
$ head -4 /proc/interrupts
           CPU0       CPU1       CPU2       CPU3
  1:          9          0          0          0  IR-IO-APIC   1-edge      i8042
  8:          0          0          0          0  IR-IO-APIC   8-edge      rtc0
  9:          0          0          0       3310  IR-IO-APIC   9-fasteoi   acpi
```

The memory the kernel itself spends on per-CPU copies is a line in `/proc/meminfo`:

```
$ grep Percpu /proc/meminfo
Percpu:            14224 kB
```

Soft interrupts are counted per CPU the same way (`TIMER` is busy on every CPU):

```
$ head -3 /proc/softirqs
                    CPU0       CPU1       CPU2       CPU3
          HI:          0          0          0          0
       TIMER:     411302     398771     402519     405893
```

> **Key idea:** give each CPU its own copy and you need no lock, only a guarantee that your task stays on its CPU while it touches the copy: `this_cpu_*`, `get_cpu()` or `preempt_disable()`. Use `local_lock_t` to say so explicitly, so the code also works under PREEMPT_RT.
