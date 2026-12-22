---
title: "Hard limits"
order: 6
level: kernel-source
summary: "No easy floating point, a small fixed stack, concurrency from every side, 21 architectures, and where Rust fits in."
topics: ["kernel_fpu_begin()", "THREAD_SIZE", "VMAP_STACK", "Rust"]
takeaways:
  - "Kernel code is built without FP or vector registers; the rare user of the FPU wraps it in `kernel_fpu_begin()` and `_end()`."
  - "Each kernel thread gets one fixed 16 KiB stack on x86_64 and arm64: keep big buffers on the heap, avoid VLAs and deep recursion."
  - "Other CPUs, interrupts, preemption and sleeping can all run code on your data at once, so use locks or atomics."
  - "Don't assume `long` size, endianness, 4 KiB pages or ordering: use `u32`, `cpu_to_le32()`, `PAGE_SIZE` and `READ_ONCE()`."
  - "Rust adds a language, not new rules: a Rust driver still has a fixed stack, no FPU and the kernel's own allocator and locks."
---

## No (easy) floating point

When a program uses floating point, the FPU registers (on x86 also the SSE and AVX registers) hold *its* values. On a system call or an interrupt the kernel does not save them, because doing that on every entry would be expensive: user values stay in the registers until the kernel switches to another task. So if kernel code touched those registers, it would silently corrupt the program's numbers.

The build makes sure that can't happen by accident. The kernel is compiled with flags that forbid FP and vector registers (`-mno-sse -mno-mmx -mno-avx ...` in `arch/x86/Makefile`, `-mgeneral-regs-only` on arm64), so even `float` and `double` won't compile in normal kernel code.

The rare code that needs the FPU (crypto with AES-NI or AVX, RAID checksums, some GPU display code) opens an explicit **FPU section**, which saves the user's state first:

```c
#include <linux/fpu.h>

if (kernel_fpu_available()) {
	kernel_fpu_begin();       /* save user FP state; disables preemption */
	mix_blocks(dst, src);     /* FP code, kept in its own file built with $(CC_FLAGS_FPU) */
	kernel_fpu_end();
}
```

| Rule | Why |
|---|---|
| keep the section short | preemption is off inside, so nothing else runs on that CPU |
| put the FP code in a separate `.c` file | only that file gets the FP compiler flags; the compiler can't spill FP instructions anywhere else |
| check `kernel_fpu_available()` once | some CPUs and configs have no usable FPU |

What changed since the book: the book only says "don't do it". Today there is a documented, architecture-independent API in `include/linux/fpu.h` (see `Documentation/core-api/floating-point.rst`), on top of each architecture's own: x86 has had `kernel_fpu_begin()` / `kernel_fpu_end()` for a long time, in `arch/x86/include/asm/fpu/api.h`.

## A small, fixed stack

A program's stack is megabytes big and grows on demand. Each kernel thread gets one fixed **kernel stack** of `THREAD_SIZE` bytes, and that is all it will ever have:

| Architecture | `THREAD_SIZE` | Defined in |
|---|---|---|
| x86_64 | 16 KiB (32 KiB with KASAN) | `arch/x86/include/asm/page_64_types.h` |
| arm64 | 16 KiB (32 KiB with KASAN; one page with 64 KiB pages) | `arch/arm64/include/asm/memory.h` |
| 32-bit x86 | 8 KiB | `arch/x86/include/asm/page_32_types.h` |

The book describes 4 or 8 KiB stacks on x86. The 4 KiB option is long gone, and 64-bit x86 moved to 16 KiB because deep call chains (a filesystem on top of a block device on top of the network) overflowed 8 KiB. Interrupts no longer borrow the interrupted thread's stack either: each CPU has its own IRQ stack.

Overflowing the stack used to mean silent memory corruption. Today `CONFIG_VMAP_STACK` (on by default on x86_64 and arm64) allocates each stack in the `vmalloc` area, where unmapped pages separate it from its neighbours:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>  guard  </code><small>unmapped</small></span>
    <span class="part part--1"><code>     kernel stack: 16 KiB     </code><small>one per thread, grows down</small></span>
    <span class="part part--4"><code>  guard  </code><small>unmapped</small></span>
  </div>
  <figcaption>A stack overflow now hits an unmapped page and oopses at once, instead of overwriting the memory next to it</figcaption>
</figure>

How to stay inside 16 KiB:

- **No big local variables.** Arrays and large structs go on the heap with `kmalloc()`. `CONFIG_FRAME_WARN` makes the compiler warn about any function whose frame is over 2048 bytes on 64-bit kernels.
- **No variable-length arrays.** They are banned (`Documentation/process/deprecated.rst`): the stack could grow by an amount nobody checked.
- **Careful with recursion.** Kernel code avoids it, or bounds it tightly.

## Concurrency from every side

A single-threaded program owns its data. Kernel data is shared, and several things can reach it at the same time:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 165" role="img" aria-label="Four sources of concurrency reach the same shared data: your code on CPU 0, the same code running on CPU 1, an interrupt handler that interrupts you, and another task that preempts you.">
    <defs><marker id="src-conc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 35L298 72" marker-end="url(#src-conc-head)" />
    <path class="edge" d="M201 130L298 93" marker-end="url(#src-conc-head)" />
    <path class="edge" d="M519 35L442 72" marker-end="url(#src-conc-head)" />
    <path class="edge" d="M519 130L442 93" marker-end="url(#src-conc-head)" />
    <g class="node node--proc"><rect x="1" y="15" width="200" height="40" rx="8" /><text x="101" y="35">CPU 0: your code</text></g>
    <g class="node node--proc"><rect x="1" y="110" width="200" height="40" rx="8" /><text x="101" y="130">CPU 1: same code</text></g>
    <g class="node node--call"><rect x="300" y="62" width="140" height="40" rx="8" /><text x="370" y="82">shared data</text></g>
    <g class="node node--call"><rect x="519" y="15" width="220" height="40" rx="8" /><text x="629" y="35">interrupt handler</text></g>
    <g class="node node--proc"><rect x="519" y="110" width="220" height="40" rx="8" /><text x="629" y="130">task preempting you</text></g>
  </svg>
  <figcaption>Without a lock, any two of these can interleave in the middle of your update</figcaption>
</figure>

| Source | What can happen |
|---|---|
| **SMP** | the same function runs on two CPUs at once, on the same data |
| **interrupts** | a handler runs in the middle of your code, on your CPU, and touches what you were touching |
| **preemption** | the scheduler stops your kernel code and runs another task that enters the same code |
| **sleeping** | your code blocks (waiting for I/O or memory) and others run meanwhile |

Kernel preemption was a new feature in the book's time. Today it is the norm: on x86 and arm64 the default model in this tree is `PREEMPT_LAZY`, and the "no forced preemption" model only remains for architectures that can't do better. `PREEMPT_RT`, the real-time patch set that turns most spinlocks into sleeping locks, has been part of mainline since 6.12. The Big Kernel Lock the book still mentions is gone. The answer is the same as ever: protect shared data with the right lock or atomic operation, and the Synchronization sections of Part II cover them. Debug options catch mistakes early: `CONFIG_PROVE_LOCKING` (lockdep) reports lock-order bugs before they deadlock, `CONFIG_KCSAN` finds data races, and `CONFIG_DEBUG_ATOMIC_SLEEP` complains when code sleeps where it must not.

## Portability

Linux runs on 21 architectures (`arch/`). Generic code must work on all of them, so it never assumes what only one CPU guarantees:

| Don't assume | Instead |
|---|---|
| `long` is 32 or 64 bits | use `u32`, `u64`, ... for fixed sizes; `unsigned long` is always pointer-sized (`BITS_PER_LONG`) |
| the CPU is little-endian | convert data with a fixed byte order: `cpu_to_le32()`, `be32_to_cpu()` |
| a page is 4 KiB | use `PAGE_SIZE` and `PAGE_SHIFT` (arm64 can run with 4, 16 or 64 KiB pages) |
| any pointer can be read | use `get_unaligned()` for data that may not be aligned |
| memory accesses happen in program order | use `READ_ONCE()`, `WRITE_ONCE()` and barriers: arm64 reorders far more than x86 |

Architecture-specific code stays in `arch/<arch>/` and offers the same interface through `<asm/...>` headers, with defaults in `include/asm-generic/`.

## Rust in the kernel

Since the book, a second language arrived. With `CONFIG_RUST=y` (it needs `rustc` and `bindgen`, which uses libclang, and works best with `LLVM=1`; `make rustavailable` says what is missing), kernel code can be written in Rust on x86_64, arm64, riscv64, LoongArch and a few more. The `rust/` directory holds the support code: the `kernel` crate with safe wrappers around C interfaces, the bindings generated from C headers, and macros like `module!`. The C core (scheduler, memory management, VFS) stays C; Rust is used for drivers on top of it. Real drivers already ship in Rust: the Android Binder driver (`drivers/android/binder/`), the Nova and Tyr GPU drivers (`drivers/gpu/nova-core/`, `drivers/gpu/drm/tyr/`), the `rnull` block driver and some network PHY drivers. `samples/rust/` has small, working examples. The rules of this module still apply: a Rust driver also has a fixed stack and no FPU, and it uses the kernel's own allocation and locking, not the Rust standard library.

## Try it

On any Linux system:

```
$ grep KernelStack /proc/meminfo
KernelStack:       14864 kB
$ ps -eLf --no-headers | wc -l
915
$ uname -v
#1 SMP PREEMPT_DYNAMIC Thu Dec 18 09:12:41 UTC 2026
$ getconf PAGESIZE
4096
$ lscpu | grep 'Byte Order'
Byte Order:                              Little Endian
```

`KernelStack` is the memory used by all kernel stacks together: 14864 KiB divided by 16 KiB is about 930 stacks, close to the 915 threads `ps` counts (kernel threads included). `uname -v` names the preemption model the kernel was built with. If your distribution ships the config, check the stack and preemption options:

```
$ grep -E '^CONFIG_(VMAP_STACK|PREEMPT_LAZY|PREEMPT_DYNAMIC|PREEMPT_RT|RUST)=' /boot/config-$(uname -r)
CONFIG_VMAP_STACK=y
CONFIG_PREEMPT_DYNAMIC=y
```

> **Key idea:** kernel code lives under hard limits: FPU only inside `kernel_fpu_begin()`/`kernel_fpu_end()`, a 16 KiB stack that never grows, shared data that other CPUs, interrupts and preempting tasks can reach at any moment, and 21 architectures to stay portable across. Rust changes the language, not these rules.
