---
title: "Kernel bugs"
order: 1
level: debugging
summary: "The kinds of kernel bug, why they are harder to chase than user-space bugs, and why you reproduce first and break things only in your lab VM."
topics: ["kernel bugs", "reproduce", "lab VM", "race"]
takeaways:
  - "A kernel bug is a crash, hang, corruption, race, leak or regression; with corruption, the crash you see is only a victim."
  - "The kernel gives you no debugger or safety net, and adding output can shift timing and hide a race."
  - "Reproduce first: shrink the steps, loop them, and record config, command line and hardware."
  - "A non-zero `/proc/sys/kernel/tainted` means the kernel may already be untrustworthy."
  - "Anything that crashes or hangs belongs in the lab VM, never on the machine you work on."
---

## Six kinds of trouble

A bug in a program kills the program. A bug in the kernel can kill the machine, or worse, quietly damage it. When something is wrong, first decide which kind you have:

| Kind | What you see | Typical cause |
|---|---|---|
| **Crash** | an oops or panic in the log | NULL or wild pointer, bad index, failed assertion |
| **Hang** | no progress; the screen is frozen or one task is stuck in `D` state | deadlock, a lock never released, waiting for hardware that never answers |
| **Corruption** | wrong data, a crash far from the cause | write past a buffer, use after free, double free |
| **Race** | fails one run in a thousand, vanishes when you add a `printk` | missing lock, wrong ordering (see [Races]({{ site.baseurl }}{% link _modules/26-01-races.md %})) |
| **Leak** | memory or objects slowly run out | an error path that skips the `kfree()` or the reference drop |
| **Regression** | worked in the last kernel, broken in this one | any change in between: found by bisecting |

The crash is the easy one: the kernel tells you where it died. Corruption is the cruel one: the crash you see is a victim, and the culprit ran minutes ago.

## Why it is harder

A user program runs under a debugger, in a process you can stop, restart and inspect. The kernel offers none of that by default.

| Problem | Why |
|---|---|
| no debugger | the kernel *is* what a debugger would ask for help; stopping it stops the machine, and your tools with it |
| no safety net | no `SIGSEGV` for the kernel's own mistakes: see [Kernel C]({{ site.baseurl }}{% link _modules/19-05-kernel-c.md %}) |
| timing | interrupts and other CPUs run at the same time; the bug may need one exact interleaving |
| hardware | a driver bug may show only on one device, firmware or board you do not own |
| state | a bug may need hours of uptime, or one rare workload |
| observation changes it | adding output or tracing shifts the timing and can hide a race |

## The ladder

Debugging a kernel is a ladder. You climb only as high as the bug forces you to, because every rung costs more setup:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 140" role="img" aria-label="The debugging tools in order of effort: printk, dynamic debug, tracing, sanitizers and debug options, and a debugger. The first three are cheap and safe on a running system; the last two need a special kernel build or a lab machine.">
    <defs><marker id="dbg-lad-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M137 40H157" marker-end="url(#dbg-lad-head)" />
    <path class="edge" d="M294 40H314" marker-end="url(#dbg-lad-head)" />
    <path class="edge" d="M451 40H471" marker-end="url(#dbg-lad-head)" />
    <path class="edge" d="M588 40H608" marker-end="url(#dbg-lad-head)" />
    <g class="node node--ok"><rect x="1" y="20" width="136" height="40" rx="8" /><text x="69" y="40">printk</text></g>
    <g class="node node--ok"><rect x="159" y="20" width="135" height="40" rx="8" /><text x="226" y="40">dyndbg</text></g>
    <g class="node node--proc"><rect x="316" y="20" width="135" height="40" rx="8" /><text x="383" y="40">tracing</text></g>
    <g class="node node--call"><rect x="473" y="20" width="115" height="40" rx="8" /><text x="530" y="40">sanitizers</text></g>
    <g class="node node--call"><rect x="610" y="20" width="129" height="40" rx="8" /><text x="674" y="40">debugger</text></g>
    <text class="edge-label" x="226" y="95">safe on a running system</text>
    <text class="edge-label" x="383" y="118">needs a trace-capable kernel</text>
    <text class="edge-label" x="620" y="95">needs a special build, a lab</text>
  </svg>
  <figcaption><span class="flow-key flow-key--ok"></span>cheap <span class="flow-key flow-key--proc"></span>moderate <span class="flow-key flow-key--call"></span>costly. The next modules take them in this order</figcaption>
</figure>

## Reproduce first

Before any tool, make the bug happen on demand. Write down the kernel version and config, the exact steps, and how often it fails. A bug you can trigger in 30 seconds can be solved; one that shows up "sometimes in production" must be turned into a script first.

- **Shrink it.** Remove steps until the smallest sequence that still fails is left.
- **Loop it.** A race that fails once in 1000 runs fails every minute inside a `while true` loop, especially on several CPUs.
- **Record the context.** Config, command line, hardware, the log from boot. Bug reports without it get no answer.
- **Check for taint.** `/proc/sys/kernel/tainted` non-zero means something already went wrong, or an out-of-tree module is loaded; see [A real module]({{ site.baseurl }}{% link _modules/34-02-a-real-module.md %}).

## Break things in the lab

Everything in this section that crashes, hangs or reboots the kernel belongs in the VM from [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %}), never on the machine you work on. `vng` boots a kernel in seconds and throws the guest away on exit, so a crash costs you nothing but the log. That changes how you debug: you can build a kernel with every checker enabled, trigger the bug, read the report, and boot again. Slow debug kernels are fine there. Production keeps the cheap tools only.

## Try it

Read the signs a running kernel already keeps:

```
$ cat /proc/sys/kernel/tainted
0
$ dmesg --level=err,warn | tail -3
[    2.114520] ACPI: PCC probing failed: disabled
[   14.502911] nvme nvme0: missing or invalid SUBNQN field.
[  611.230487] TCP: request_sock_TCP: Possible SYN flooding on port 443.
$ grep -E 'DEBUG_KERNEL|KASAN|KFENCE' /boot/config-$(uname -r) | head -4
CONFIG_DEBUG_KERNEL=y
CONFIG_HAVE_ARCH_KASAN=y
# CONFIG_KASAN is not set
CONFIG_KFENCE=y
```

The first command says whether the kernel can still be trusted. The second lists what it complained about since boot. The third shows which checkers your kernel has. A distribution kernel usually has the cheap ones only.

> **Key idea:** a kernel bug is a crash, hang, corruption, race, leak or regression, and the kernel gives you no debugger to look at it, so you make it reproducible first and then climb from cheap tools to expensive ones, breaking things only in your lab VM.
