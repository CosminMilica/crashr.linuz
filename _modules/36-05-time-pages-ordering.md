---
title: "Time, pages & ordering"
order: 5
level: portability
summary: "Never assume HZ, a 4 KiB page, or strong memory ordering; write for SMP, preemption and high memory, and keep a checklist."
topics: ["HZ", "PAGE_SIZE", "memory ordering", "release/acquire"]
takeaways:
  - "`HZ` can be 100, 250, 300 or 1000, so write `msecs_to_jiffies(2000)`, never `2 * 100`."
  - "Page size is 4, 16 or 64 KiB depending on the build, so use `PAGE_SIZE` and `PAGE_SHIFT`, never `4096` or `12`."
  - "x86 orders memory strictly and arm64 does not, so publish a flag with `smp_store_release()` and read it with `smp_load_acquire()`."
  - "`READ_ONCE()` and `WRITE_ONCE()` stop compiler tricks only; they order nothing for other CPUs."
  - "Write as if SMP, preemption and high memory are always on, even if your test machine has one CPU."
---

## Four things that change per machine

Most portability bugs come from four assumptions that are true on the developer's machine and false on someone else's. Each has a rule.

| Assumption | Why it fails | Rule |
|---|---|---|
| the timer ticks at 100 Hz | `HZ` is a build choice: 100, 250, 300 or 1000 | convert, never count ticks |
| a page is 4 KiB | arm64 and others run with 16 KiB or 64 KiB | use `PAGE_SIZE`, `PAGE_SHIFT` |
| memory is ordered like program order | arm64 and POWER reorder freely; x86 mostly doesn't | use acquire/release and barriers |
| one CPU, no preemption | most machines are SMP, and most kernels preemptible | always lock |

## Time: never assume HZ

[Jiffies]({{ site.baseurl }}{% link _modules/28-02-jiffies.md %}) count timer ticks, and `HZ` is the number of ticks per second. In `kernel/Kconfig.hz` you choose `HZ_100`, `HZ_250`, `HZ_300` or `HZ_1000`, and the architecture sets the default. If you write `timeout = 2 * 100` meaning "two seconds", you get exactly that only at `HZ=100`: at `HZ=250` it is 0.8 seconds, at 1000 it is 0.2. Do this instead:

```c
/* simplified */
unsigned long timeout = jiffies + msecs_to_jiffies(2000);   /* 2 s at any HZ */
if (time_after(jiffies, timeout))
	return -ETIMEDOUT;
```

`msecs_to_jiffies()` and `jiffies_to_msecs()` are in `include/linux/jiffies.h`. Compare with `time_after()` so a wrap of the counter doesn't hurt. Anything shown to user space (in `/proc`, `ioctl` or a system call) must be in a fixed unit; the user-visible tick rate is `USER_HZ`, not `HZ`.

## Pages: never assume 4 KiB

A page is the unit the MMU maps and the allocator hands out (see [Pages and folios]({{ site.baseurl }}{% link _modules/29-01-pages-and-folios.md %})). Its size comes from `CONFIG_PAGE_SHIFT` (`arch/Kconfig`), and `include/vdso/page.h` builds the macros from it:

| Macro | Value |
|---|---|
| `PAGE_SHIFT` | `CONFIG_PAGE_SHIFT`: 12 for 4 KiB, 14 for 16 KiB, 16 for 64 KiB |
| `PAGE_SIZE` | `1 << PAGE_SHIFT` |
| `PAGE_MASK` | the mask that clears the offset inside a page |
| `PAGE_ALIGN(addr)` | round up to a page boundary (`include/linux/mm.h`) |

x86 always uses 4 KiB. arm64 lets you build for 4, 16 or 64 KiB, and some distributions ship 64 KiB kernels, so code that hard-codes 4096 breaks there. Typical mistakes: a buffer sized `4096` that is meant to be "one page"; shifting by `12`; assuming a `struct` of a certain size fits in a page. Also, user space gets the page size from `getpagesize()`, never from a constant.

## Ordering: never assume x86

The CPU and the compiler both may reorder memory accesses, as long as one thread can't tell. Another CPU can tell. See [Barriers]({{ site.baseurl }}{% link _modules/27-10-barriers.md %}) for the machinery; for portability, the point is that **x86 is strict** (stores are seen in order, loads are not moved after stores), so broken code often passes every test there, and **arm64 is weak** and exposes the bug.

The classic: publish data, then a flag.

```c
/* simplified: producer */
data = 42;
WRITE_ONCE(ready, 1);              /* WRONG on arm64: may become visible before data */

/* fixed */
data = 42;
smp_store_release(&ready, 1);      /* data is visible before ready */

/* consumer */
if (smp_load_acquire(&ready))      /* after this, data is guaranteed to be 42 */
	use(data);
```

Prefer the release/acquire pair, or a lock, to a bare `smp_mb()`: they say what you mean and are cheaper on weak CPUs. `Documentation/memory-barriers.txt` is the reference, and the `smp_` variants (`include/asm-generic/barrier.h`) shrink to a compiler barrier on a single-CPU build.

> **Note:** `READ_ONCE()` and `WRITE_ONCE()` only stop the compiler from merging or re-reading an access. They do not order anything for other CPUs.

## SMP, preemption and high memory

Write **as if all three are always on**, even when your test machine has one CPU:

| Feature | What to do |
|---|---|
| SMP | protect shared data with a lock or an atomic, always; see [Preemption and per-CPU]({{ site.baseurl }}{% link _modules/27-09-preemption-and-per-cpu.md %}) |
| preemption | assume you can be switched out between any two lines; per-CPU data needs `get_cpu_var()` or a disabled-preemption region |
| high memory | a page may have no permanent kernel mapping on 32-bit; map it with `kmap_local_page()` before touching it ([High memory]({{ site.baseurl }}{% link _modules/29-10-high-memory.md %})) |

On a 64-bit kernel `kmap_local_page()` is nearly free, so it costs nothing to use it right.

## Checklist

| Before you commit | Question |
|---|---|
| word size | does this work if `long` is 32 bits? |
| alignment | do I cast a byte pointer to a wider type? |
| byte order | is this on-disk or on-wire data converted? |
| time | do I use `msecs_to_jiffies()` and not tick counts? |
| pages | did I write `4096` or `12` anywhere? |
| ordering | does another CPU read what I publish? |
| concurrency | is the data safe with SMP, preemption and interrupts on? |

## Try it

Check what your machine uses, from user space:

```
$ getconf PAGESIZE
4096
$ getconf CLK_TCK
100
```

`CLK_TCK` is `USER_HZ`, always 100 for programs: the kernel converts its internal `HZ` before it shows you anything. On a distribution kernel with 64 KiB pages (some arm64 server kernels), `getconf PAGESIZE` prints `65536`. In your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})), `grep CONFIG_HZ= /boot/config-$(uname -r)` shows the tick rate your kernel was built with, for example `CONFIG_HZ=250`.

> **Key idea:** Never hard-code a tick rate, a page size or an ordering that your own CPU happens to give you; convert time, use `PAGE_SIZE`, use release/acquire or locks, and always write as if SMP, preemption and high memory are on.
