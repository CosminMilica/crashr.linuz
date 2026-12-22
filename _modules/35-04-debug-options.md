---
title: "Debug options"
order: 4
level: debugging
summary: "The kernel's built-in checkers: KASAN, KFENCE, UBSAN, KCSAN, kmemleak, lockdep and friends. What each finds, what it costs and where to run it."
topics: ["KASAN", "KFENCE", "UBSAN", "kmemleak"]
takeaways:
  - "The checkers instrument code at build time and report the first violation with a stack trace; all need `CONFIG_DEBUG_KERNEL`."
  - "KASAN finds out-of-bounds access and use after free at about 2x slowdown: keep it in the lab, CI and fuzzing."
  - "KFENCE samples a few allocations at near-zero cost, which is why it can be on in production."
  - "`PROVE_LOCKING` and `DEBUG_ATOMIC_SLEEP` catch a bad path on first execution, so enable them for new locking code."
  - "KASAN and KCSAN cannot be combined in one build, and KCSAN reports need triage."
---

## A menu of checkers

The book lists a few debug options: slab debugging, stack overflow checks, and little else. Today the kernel ships a whole set of checkers, most of them built on the same idea: **instrument the code at build time, check every risky operation at run time, and print a report with a stack trace at the first violation.** You switch them on with Kconfig options, under "Kernel hacking" (`lib/Kconfig.debug` and its neighbours). They require `CONFIG_DEBUG_KERNEL`, a gate option that only exposes the menu.

## The table

| Option | Finds | Cost | Where to use it |
|---|---|---|---|
| `KASAN` | out-of-bounds access, use after free | about 2x slower, 2-3x memory | lab, CI, fuzzing |
| `KFENCE` | the same, but only on a sample of allocations | near zero | production |
| `UBSAN` | undefined behaviour: array bounds, shifts, overflow | small to moderate | lab, CI |
| `KCSAN` | data races | large | lab, targeted runs |
| `DEBUG_KMEMLEAK` | memory allocated and never freed | moderate | lab, one subsystem at a time |
| `PROVE_LOCKING` | lock-order bugs, locks taken in the wrong context | large | lab, always for new locking code |
| `DEBUG_ATOMIC_SLEEP` | sleeping where sleeping is forbidden | small | lab, always |
| `DEBUG_OBJECTS` | misuse of timers, work items, other lifetime-bound objects | moderate | lab |
| `DEBUG_INFO_BTF` | not a checker: type data that BPF tools and `pahole` need | larger kernel image, no run-time cost | everywhere |

The costs are rough: they depend on workload and compiler.

## KASAN and KFENCE

**KASAN** (`menuconfig KASAN` in `lib/Kconfig.kasan`) keeps a shadow map: one byte describes the state of every 8 bytes of kernel memory. The compiler adds a check before each load and store. Access a freed object, or one byte past the end of an allocation, and the shadow says no. The report names the access, the address, and where the memory was allocated and freed. Mode `KASAN_GENERIC` works on x86 and arm64; arm64 also has tag-based modes using the hardware's memory tags.

**KFENCE** (`lib/Kconfig.kfence`) gets most of the value without the bill. Every so often (`kfence.sample_interval` in milliseconds, boot parameter) one allocation is placed in a special guarded pool, next to an inaccessible page. A bug that touches it faults at once. Most allocations are never sampled, so overhead is small, but over days a bug on a busy machine will be caught: that is why distributions can ship it enabled. See `Documentation/dev-tools/kfence.rst`.

```
BUG: KASAN: slab-use-after-free in mydev_read+0x3c/0xa0 [mydev]
Read of size 8 at addr ffff888104a1c010 by task cat/2210
Allocated by task 2203:  ... mydev_open+0x2e/0x90
Freed by task 2209:      ... mydev_release+0x1c/0x40
```

The three stacks (use, allocation, free) usually show the bug at a glance.

## UBSAN, KCSAN, kmemleak

- **UBSAN** (`lib/Kconfig.ubsan`) catches things the C standard leaves undefined. The most useful part today is `UBSAN_BOUNDS`: arrays indexed out of range.
- **KCSAN** (`lib/Kconfig.kcsan`) finds data races without knowing your locking rules. It watches some accesses for a moment and reports two CPUs that touch one variable, one of them writing, with no lock or marking. It does not prove correctness; some reports are benign, so expect to triage them ([Races]({{ site.baseurl }}{% link _modules/26-01-races.md %})).
- **kmemleak** (`mm/Kconfig.debug`) scans memory for pointers, like a garbage collector, and reports allocations that nothing points to. You ask for it: `echo scan > /sys/kernel/debug/kmemleak`, then read the same file.

## Locking and sleeping

`PROVE_LOCKING` is the lockdep validator from [Deadlocks]({{ site.baseurl }}{% link _modules/26-03-deadlocks.md %}). `DEBUG_ATOMIC_SLEEP` prints "BUG: sleeping function called from invalid context" when code that can sleep (`mutex_lock()`, `GFP_KERNEL` allocations) runs with a spinlock held or in an interrupt handler. Both catch bugs on the first execution of the bad path, not only when the unlucky timing arrives, which is why you turn them on for any new locking code.

## Choosing

1. Debug a crash or corruption: `KASAN` + `UBSAN` in the lab VM.
2. Suspect locking: `PROVE_LOCKING`, `DEBUG_ATOMIC_SLEEP`, then `KCSAN`.
3. Memory use grows: `DEBUG_KMEMLEAK`.
4. Rare bug in production: `KFENCE`.

You can combine KASAN and lockdep, but not KASAN and KCSAN in one build. Details of each are in `Documentation/dev-tools/`.

## Try it

See what your kernel was built with:

```
$ zcat /proc/config.gz | grep -E '^CONFIG_(DEBUG_KERNEL|KASAN|KFENCE|UBSAN|KCSAN|DYNAMIC_DEBUG)='
CONFIG_DEBUG_KERNEL=y
CONFIG_KFENCE=y
CONFIG_DYNAMIC_DEBUG=y
$ cat /sys/module/kfence/parameters/sample_interval
100
```

If there is no `/proc/config.gz`, try `/boot/config-$(uname -r)`. To use KASAN, enable `CONFIG_KASAN` in the kernel config of your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})), rebuild, and boot.

> **Key idea:** the debug options instrument the kernel at build time and report the first violation with a stack trace. Use KASAN, UBSAN, KCSAN and lockdep in the lab, KFENCE on production machines, and always enable the sleeping-in-atomic check.
