---
title: "Enter Linux"
order: 2
level: meet-the-kernel
summary: "How a student's kernel became the most widely shared code base: architectures, the GPLv2, the people, the size."
topics: ["GPLv2", "arch/", "MAINTAINERS", "taint"]
takeaways:
  - "Linux is Unix-like, not Unix: it implements the POSIX interface but contains no Unix source code."
  - "Strictly, Linux is only the kernel; C library, toolchain, utilities and the distribution are separate projects."
  - "The kernel is GPLv2 only; the `Linux-syscall-note` means programs that only make system calls can use any license."
  - "A proprietary module taints the kernel (flag `P`) and developers usually won't debug it; see `/proc/sys/kernel/tainted`."
  - "Around 38 million lines of C, mostly hardware support; the core in `kernel/` and `mm/` is about 2%."
---

## 1991

Linus Torvalds, a student in Helsinki, wanted a free Unix-like system for his new Intel 386 PC. Minix existed, but its license made it hard to share changes and he disagreed with parts of its design. He started with a terminal emulator, kept adding to it until it was a kernel, and posted it on the Internet in late 1991. Developers joined almost at once, and the license soon made it a shared project instead of one person's.

Linux is **Unix-like, not Unix**. It implements the Unix interface defined by POSIX, so Unix programs build and run on it, but it contains no Unix source code. That freedom let it drop Unix designs it did not like (more in [Linux vs Unix]({{ site.baseurl }}{% link _modules/18-04-linux-vs-unix.md %})).

## Kernel or system?

"Linux" means two things. Strictly, it is only the kernel. In everyday use, it is the whole system built around it:

| Part | Examples | Who makes it |
|---|---|---|
| **kernel** | the code in this Part of the course | kernel developers, one tree |
| C library | glibc, musl | separate projects |
| toolchain | GCC or Clang, binutils | separate projects |
| base utilities | coreutils, util-linux, systemd, a shell | separate projects |
| distribution | Debian, Fedora, Ubuntu, Android | packages all of the above, often with its own kernel patches |

From here on, "Linux" means the kernel. For the user-space side, see [User space]({{ site.baseurl }}{% link _modules/01-04-user-space.md %}).

## Where it runs

The book listed Alpha, ARM, PowerPC, SPARC and x86-64. All of them are still in the tree; each CPU family has a directory under `arch/`:

| Group | Directories in `arch/` |
|---|---|
| PCs and servers | `x86` (32- and 64-bit), `arm64`, `powerpc`, `s390` (IBM mainframes) |
| newer families | `riscv`, `loongarch` |
| embedded | `arm`, `mips`, `arc`, `csky`, `hexagon`, `microblaze`, `nios2`, `openrisc`, `sh`, `xtensa` |
| older workstations | `alpha`, `parisc`, `sparc`, `m68k` |
| not a CPU | `um`: User-Mode Linux runs the kernel as an ordinary process, handy for tests |

That is 21 directories in the 7.4 tree. Families also leave: Itanium (`ia64`) was removed in newer kernels after its users disappeared. The same code base runs phones (Android), routers, cars, every TOP500 supercomputer and most cloud servers.

## The license: GPLv2 only

The kernel is under the GNU General Public License, **version 2 only**. You may read, change and redistribute it. If you distribute a changed kernel, you must give your users the same rights, including the source code. The developers chose not to move to GPLv3.

The top-level `COPYING` file states it in one line, and every source file starts with a similar machine-readable tag:

```
SPDX-License-Identifier: GPL-2.0 WITH Linux-syscall-note
```

| Rule | What it means | Where |
|---|---|---|
| `GPL-2.0` | the kernel's license | `LICENSES/preferred/GPL-2.0` |
| `Linux-syscall-note` | a program that only makes system calls is not a "derived work": any license is fine for user space | `LICENSES/exceptions/Linux-syscall-note` |
| `EXPORT_SYMBOL_GPL()` | some kernel functions can only be used by modules that declare a GPL-compatible `MODULE_LICENSE()` | `include/linux/export.h`, `include/linux/module.h` |
| taint flag `P` | loading a proprietary module marks the kernel as "tainted"; developers usually won't debug such a kernel | `Documentation/admin-guide/tainted-kernels.rst` |

## Who builds it

The kernel is developed in the open by a loose network of people, most of them paid by companies. The process documents in the tree give the scale: about 2,000 developers take part over a year, a typical cycle has over 1,000 developers from more than 100 companies, and a release carries around 13,000 changes (`Documentation/process/1.Intro.rst` and `2.Process.rst`).

The `MAINTAINERS` file lists who looks after which part. Counting its status lines (`grep -c '^S:' MAINTAINERS`) in the 7.4 tree gives 3,363 entries. About 2,300 say `Maintained` (someone looks after it), 825 say `Supported` (someone is paid to), and around 140 say `Orphan`. Linus Torvalds still makes every mainline release; the [Community]({{ site.baseurl }}{% link _modules/18-06-community.md %}) module shows how changes reach him.

## How big it is

These numbers come from counting files in the 7.4 tree with `find` (and `wc -l` for lines). They grow with every release, so treat them as orders of magnitude:

| Count | Value |
|---|---|
| files | about 97,000 |
| C source and header files | about 65,000 |
| lines in those C files | about 38 million |
| Rust files | under 600 |

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 236" role="img" aria-label="Share of the 38 million lines of C in each top-level directory: drivers 70 percent, arch 6 percent, fs 4.5 percent, sound 4.5 percent, net 3.4 percent, kernel and mm together 2.2 percent, everything else 10 percent.">
    <text class="edge-label" x="75" y="27">drivers/</text>
    <text class="edge-label" x="75" y="59">arch/</text>
    <text class="edge-label" x="75" y="91">fs/</text>
    <text class="edge-label" x="75" y="123">sound/</text>
    <text class="edge-label" x="75" y="155">net/</text>
    <text class="edge-label" x="75" y="187">kernel/ + mm/</text>
    <text class="edge-label" x="75" y="219">everything else</text>
    <g class="node node--proc"><rect x="160" y="10" width="480" height="24" rx="4" /></g>
    <g class="node node--muted"><rect x="160" y="42" width="40" height="24" rx="4" /></g>
    <g class="node node--muted"><rect x="160" y="74" width="31" height="24" rx="4" /></g>
    <g class="node node--muted"><rect x="160" y="106" width="31" height="24" rx="4" /></g>
    <g class="node node--muted"><rect x="160" y="138" width="23" height="24" rx="4" /></g>
    <g class="node node--call"><rect x="160" y="170" width="15" height="24" rx="4" /></g>
    <g class="node node--muted"><rect x="160" y="202" width="68" height="24" rx="4" /></g>
    <text class="edge-label" x="672" y="27">70%</text>
    <text class="edge-label" x="224" y="59">6%</text>
    <text class="edge-label" x="219" y="91">4.5%</text>
    <text class="edge-label" x="219" y="123">4.5%</text>
    <text class="edge-label" x="207" y="155">3.4%</text>
    <text class="edge-label" x="199" y="187">2.2%</text>
    <text class="edge-label" x="256" y="219">10%</text>
  </svg>
  <figcaption>Where the lines of C live: amber is the core (scheduler, processes, memory management)</figcaption>
</figure>

Most of the kernel is hardware support. The core that the next sections study, `kernel/` and `mm/`, is about 2% of the lines. A typical build compiles only the drivers your configuration selects.

> **Note:** `Documentation/process/1.Intro.rst` still says "over 8 million lines". Documentation lags behind the code; when a number matters, count it in the tree yourself.

## Try it

The kernel's name and release, as the kernel itself reports them:

```
$ cat /proc/sys/kernel/ostype /proc/sys/kernel/osrelease
Linux
7.0.12-linuxkit
```

Is your kernel tainted? `0` means no. Any other value is a sum of flags:

```
$ cat /proc/sys/kernel/tainted
4096
$ t=$(cat /proc/sys/kernel/tainted); for i in $(seq 0 19); do [ $(( (t>>i)&1 )) -eq 1 ] && echo "bit $i set"; done
bit 12 set
```

Bit 12 is `O`: an out-of-tree module is loaded (here, one from the container host's vendor). Look the bits up in `Documentation/admin-guide/tainted-kernels.rst`. Bit 0 would be `P`, a proprietary module.

> **Key idea:** Linux is a Unix-like kernel, written from scratch, licensed GPLv2 only, and built by thousands of developers from hundreds of companies. Most of its 38 million lines of C are drivers; the core is small.
