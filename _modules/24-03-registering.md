---
title: "Registering"
order: 3
level: interrupts
summary: "request_irq() and its flags today, free_irq(), devm_request_irq(), and threaded interrupts with request_threaded_irq() and the irq/N-name kernel threads."
topics: ["request_irq()", "IRQF_SHARED", "threaded IRQ", "threadirqs"]
takeaways:
  - "`request_irq()` takes the IRQ number, handler, `IRQF_*` flags, a name and a `dev` cookie; it can sleep, so not in a handler."
  - "On a shared line every user sets `IRQF_SHARED` and passes a unique non-NULL `dev`, which `free_irq()` uses to find the handler."
  - "`devm_request_irq()` frees the line for you on unbind or a failed probe, so use it in new drivers."
  - "`request_threaded_irq()` splits work: a tiny hard handler returns `IRQ_WAKE_THREAD`, and an `irq/N-name` thread may sleep."
  - "With `handler = NULL` you must set `IRQF_ONESHOT`; `threadirqs` (and `PREEMPT_RT` by default) threads every handler."
---

## Asking for a line

A driver tells the kernel "call this function when IRQ N fires" with `request_irq()`. The declaration is in `include/linux/interrupt.h`:

```c
/* simplified from include/linux/interrupt.h */
int request_irq(unsigned int irq, irq_handler_t handler,
                unsigned long flags, const char *name, void *dev);
void *free_irq(unsigned int irq, void *dev_id);
```

| Argument | Meaning |
|---|---|
| `irq` | the IRQ number: from the platform, PCI core or device tree, never hard-coded in a modern driver |
| `handler` | your `irq_handler_t` from [Handlers]({{ site.baseurl }}{% link _modules/24-02-handlers.md %}) |
| `flags` | `IRQF_*` bits, below |
| `name` | the label shown in `/proc/interrupts` |
| `dev` | cookie handed back to the handler. **Required and unique** if the line is shared, because `free_irq()` uses it to find which handler to remove |

It returns 0, or a negative error (`-EBUSY` if the line is taken and not shared, `-EINVAL`, `-ENOMEM`). Check it. It can **sleep** (it allocates memory and creates a `/proc` entry), so call it from probe or open code, never from a handler. `free_irq()` also sleeps: it waits for a running handler on another CPU to finish, so it must be called after you stopped the device from raising the interrupt.

Since `request_irq()` is only a wrapper around `request_threaded_irq()` with no thread function, they share one implementation in `kernel/irq/manage.c`.

## The flags today

| Flag | Meaning |
|---|---|
| `IRQF_SHARED` | several devices may use this line. All users must set it. Needs a non-NULL `dev` |
| `IRQF_TRIGGER_RISING`, `_FALLING`, `_HIGH`, `_LOW` | edge or level, if the firmware did not already configure it |
| `IRQF_ONESHOT` | keep the line masked until the threaded handler is done (see below) |
| `IRQF_NO_THREAD` | never run this one in a thread, even with `threadirqs` |
| `IRQF_NO_AUTOEN` | don't enable the line yet; the driver calls `enable_irq()` when it is ready |
| `IRQF_PERCPU` | one instance per CPU, not balanced |
| `IRQF_NOBALANCING` | exclude from irq balancing |
| `IRQF_NO_SUSPEND` | keep the line alive during suspend |
| `IRQF_TIMER` | for timer interrupts: implies `IRQF_NO_SUSPEND` and `IRQF_NO_THREAD` |

> **Note:** The book lists `IRQF_DISABLED` and `IRQF_SAMPLE_RANDOM`. Both are gone from the tree. `IRQF_DISABLED` made a handler run with interrupts enabled; today handlers always run with local interrupts disabled, so the flag meant nothing. For randomness, the core now calls `add_interrupt_randomness()` for every interrupt in `kernel/irq/handle.c`, and drivers can't opt in or out.

## devm_ and the managed form

Forgetting `free_irq()` on an error path is a classic bug. `devm_request_irq()` ties the registration to the device: when the driver is unbound or probe fails, the kernel frees the line for you. The same exists for the threaded form, `devm_request_threaded_irq()`. Most new drivers use these.

## Threaded interrupts

The big change since the book. `request_threaded_irq()` takes **two** functions:

```c
/* simplified from include/linux/interrupt.h */
int request_threaded_irq(unsigned int irq, irq_handler_t handler,
                         irq_handler_t thread_fn, unsigned long flags,
                         const char *name, void *dev);
```

The **hard** handler runs in interrupt context, as before. If it returns `IRQ_WAKE_THREAD`, the kernel wakes a dedicated kernel thread that calls `thread_fn` in **process context**: it can sleep, take mutexes, talk to an I2C or SPI chip. That is the reason threaded handlers took over for slow buses.

<figure class="flow" style="--w: 840px">
  <svg viewBox="0 0 840 150" role="img" aria-label="An interrupt calls the hard handler in interrupt context. It returns IRQ_WAKE_THREAD. The kernel wakes the kernel thread irq slash N dash name, which runs thread_fn in process context where sleeping is allowed.">
    <defs><marker id="irq-thr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 50H176" marker-end="url(#irq-thr-head)" />
    <path class="edge" d="M341 50H489" marker-end="url(#irq-thr-head)" />
    <path class="edge" d="M653 50H700" marker-end="url(#irq-thr-head)" />
    <text class="edge-label" x="415" y="38">IRQ_WAKE_THREAD</text>
    <g class="node node--muted"><rect x="1" y="30" width="120" height="40" rx="8" /><text x="61" y="50">interrupt</text></g>
    <g class="node node--call"><rect x="178" y="30" width="163" height="40" rx="8" /><text x="259" y="50">hard handler</text></g>
    <g class="node node--proc"><rect x="491" y="30" width="163" height="40" rx="8" /><text x="572" y="50">irq/N-name</text></g>
    <g class="node node--ok"><rect x="702" y="30" width="130" height="40" rx="8" /><text x="767" y="50">thread_fn</text></g>
    <text class="edge-label" x="259" y="100">interrupt context, fast</text>
    <text class="edge-label" x="572" y="100">process context, may sleep</text>
  </svg>
  <figcaption>The thread is created at request time, and sleeps until the hard handler wakes it</figcaption>
</figure>

Three variants:

| You pass | What happens |
|---|---|
| `handler` and `thread_fn` | hard part decides, returns `IRQ_WAKE_THREAD` if work is left |
| `handler = NULL`, `thread_fn` | the kernel uses a default hard handler that only returns `IRQ_WAKE_THREAD`. You **must** set `IRQF_ONESHOT`, so a level-triggered line is not re-raised before the thread has silenced the device |
| `handler` only | classic, no thread |

The thread is named `irq/<number>-<name>` and is a normal task (a `SCHED_FIFO` one at priority 50), so you can see it in `ps` and pin or re-prioritize it with `chrt` and `taskset`. See [Sleep & wake]({{ site.baseurl }}{% link _modules/21-05-sleep-and-wake.md %}) for why that costs a wakeup.

## Forcing everything into threads

Boot with `threadirqs` (see [Kernel parameters]({{ site.baseurl }}{% link _modules/05-03-kernel-parameters.md %})) and the kernel turns every handler into a threaded one: `irq_setup_forced_threading()` in `kernel/irq/manage.c` swaps your handler for a stub and runs it in the thread. The exceptions are handlers with `IRQF_NO_THREAD`, `IRQF_PERCPU` or `IRQF_TIMER`. A kernel built with `PREEMPT_RT` does this by default, which is how real-time Linux gets bounded latency: interrupt handlers become tasks that the scheduler can preempt.

## Try it

Kernel threads for threaded interrupts exist only for drivers that asked for them, so a small VM may show none. A laptop or server with NVMe and Wi-Fi usually does:

```
$ ps -eo pid,comm,cls,rtprio | grep -E 'irq/|CLS'
    PID COMMAND         CLS RTPRIO
  101 irq/9-acpi        FF      50
  214 irq/16-i801_smb   FF      50
  433 irq/38-iwlwifi:de FF      50
```

`ps` shows `FF` (SCHED_FIFO) and priority 50. Names longer than 15 characters are cut. Compare with a line's registered handlers:

```
$ cat /sys/kernel/irq/9/actions
acpi
```

Boot once with `threadirqs` in the kernel command line (in your lab VM, see [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})) and the same `ps` shows one thread per interrupt line.

> **Key idea:** `request_irq()` plugs a handler into a line, and `free_irq()` removes it; the `dev_id` cookie tells shared handlers apart. A threaded interrupt splits the work: a tiny hard handler answers the device, and an `irq/N-name` kernel thread does the rest where it may sleep.
