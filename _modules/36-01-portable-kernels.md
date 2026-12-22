---
title: "Portable kernels"
order: 1
level: portability
summary: "How one source tree runs on 21 architectures: generic code, arch/<arch>/ and asm-generic defaults, and what a new port must provide."
topics: ["arch/", "asm-generic", "generic-y", "32-bit vs 64-bit"]
takeaways:
  - "Core code is plain C written once; CPU-specific code lives in `arch/ARCH/` behind `asm/` headers."
  - "A new port starts nearly empty: `generic-y +=` in the arch `Kbuild` falls back to `include/asm-generic/`."
  - "`arch/` holds 21 directories today; unmaintained ports such as ia64 get deleted."
  - "Never put `#ifdef CONFIG_X86` in generic code; add a function or Kconfig symbol with a generic default the arch can override."
---

## One tree, many CPUs

The same `git clone` builds a kernel for a phone, a laptop, a mainframe and a router. That works because most of the tree doesn't know which CPU it runs on. [The source tree]({{ site.baseurl }}{% link _modules/19-02-the-source-tree.md %}) showed the layout; this module shows the rule behind it.

Linux takes the middle road. Core code (scheduler, memory manager, file systems, networking, most drivers) is plain C and is written once. Code that must touch the hardware, or must be fast on one CPU, lives in `arch/<arch>/`. The two meet through a fixed set of interfaces.

## The layers

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="Generic code in kernel, mm, fs and drivers includes linux headers, which include asm headers. Each asm header comes either from the architecture's own include/asm directory or, when the architecture does not need its own, from include/asm-generic. Both lead to the machine.">
    <defs><marker id="port-layer-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M370 50V80" marker-end="url(#port-layer-head)" />
    <path class="edge" d="M370 120V150" marker-end="url(#port-layer-head)" />
    <path class="edge" d="M300 190L190 210" marker-end="url(#port-layer-head)" />
    <path class="edge" d="M440 190L550 210" marker-end="url(#port-layer-head)" />
    <g class="node node--proc"><rect x="170" y="10" width="400" height="40" rx="8" /><text x="370" y="30">generic code: kernel/ mm/ fs/ net/ drivers/</text></g>
    <g class="node node--call"><rect x="220" y="80" width="300" height="40" rx="8" /><text x="370" y="100">include/linux/*.h</text></g>
    <g class="node node--call"><rect x="220" y="150" width="300" height="40" rx="8" /><text x="370" y="170">#include &lt;asm/xxx.h&gt;</text></g>
    <g class="node node--ok"><rect x="10" y="210" width="360" height="36" rx="8" /><text x="190" y="228">arch/&lt;arch&gt;/include/asm/xxx.h</text></g>
    <g class="node node--muted"><rect x="390" y="210" width="340" height="36" rx="8" /><text x="560" y="228">include/asm-generic/xxx.h</text></g>
  </svg>
  <figcaption>Generic code only ever names <code>&lt;asm/...&gt;</code>; the build picks the architecture's own header or the generic default</figcaption>
</figure>

The default is the trick. If an architecture has nothing special to say about `<asm/mmzone.h>`, its `arch/<arch>/include/asm/Kbuild` lists `generic-y += mmzone.h` and the build generates a one-line wrapper that includes `include/asm-generic/mmzone.h`. Look at `arch/arm64/include/asm/Kbuild` to see it. A new port starts nearly empty and overrides only what its CPU does differently.

## Which architectures

Today `arch/` holds 21 directories:

| Family | Directories |
|---|---|
| x86 | `x86` (32- and 64-bit in one directory) |
| ARM | `arm` (32-bit), `arm64` |
| RISC-V, LoongArch | `riscv`, `loongarch` |
| POWER, IBM Z | `powerpc`, `s390` |
| MIPS, SPARC, PA-RISC | `mips`, `sparc`, `parisc` |
| older or embedded | `alpha`, `arc`, `csky`, `hexagon`, `m68k`, `microblaze`, `nios2`, `openrisc`, `sh`, `xtensa` |
| special | `um`: User-Mode Linux, a kernel that runs as a process on another Linux |

The book's list had ia64, h8300 and others. They are gone (ia64 was the big one): unmaintained ports get deleted. A port needs people who test it.

## 32-bit and 64-bit

Several directories hold both. `x86` builds either, chosen by `CONFIG_64BIT`; `powerpc` and `mips` do the same. The 32-bit side shrinks every year, but it still decides how you write generic code: `unsigned long` is 32 bits there, a pointer is 32 bits, and memory above a limit needs [high memory]({{ site.baseurl }}{% link _modules/29-10-high-memory.md %}). The next module covers the types.

## What an architecture provides

| Area | What the port writes | Example in `arch/arm64/` |
|---|---|---|
| boot and entry | first instructions, exception and system call entry | `kernel/entry.S` |
| tasks | register setup, `current`, switching stacks | `kernel/process.c` |
| memory | page table format, TLB flushing, `PAGE_SIZE` | `include/asm/pgtable.h` |
| user access | `copy_to_user()` and its fault handling | `include/asm/uaccess.h` |
| concurrency | atomics, barriers, bit operations | `include/asm/atomic.h`, `barrier.h` |
| interrupts, time | interrupt controller and clock drivers, `HZ` source | `kernel/` and `drivers/` |
| build | `Kconfig` and `Makefile` that select all of the above | `Kconfig`, `Makefile` |

Hooks go the other way too. Generic code asks "does this CPU have feature X?" through Kconfig symbols such as `HAVE_ARCH_TRACEHOOK` or `ARCH_HAS_DMA_OPS` (see `arch/Kconfig`), and the architecture says `select` for what it supports.

> **Note:** don't `#ifdef CONFIG_X86` in generic code. If you need a different behavior per CPU, add a function or a Kconfig symbol, give it a default in a generic header, and let the architecture override it.

## Try it

Which architecture is your kernel built for, and how wide is `long`? On an arm64 machine:

```
$ uname -m
aarch64
$ getconf LONG_BIT
64
```

In your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})), in the source tree, count the ports and see the generic defaults used by one of them:

```
$ ls -d arch/*/ | wc -l
21
$ grep generic-y arch/arm64/include/asm/Kbuild | head -3
generic-y += early_ioremap.h
generic-y += mcs_spinlock.h
generic-y += mmzone.h
```

> **Key idea:** Linux stays portable by putting almost everything in generic C and pushing the CPU-specific parts behind `<asm/...>` headers, with `include/asm-generic/` as the default for a new port.
