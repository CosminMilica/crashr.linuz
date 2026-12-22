---
title: "The source tree"
order: 2
level: kernel-source
summary: "What each top-level directory of the kernel holds, where the bulk of the code is, and how to find the file you need."
topics: ["arch/", "include/", "MAINTAINERS", "git grep"]
---

## The top level

A fresh tree has about 20 directories and a handful of files at the top. Each directory is a subsystem or a support area:

| Directory | What it holds |
|---|---|
| `arch/` | everything specific to one CPU architecture: boot code, entry, page tables, `asm/` headers (21 architectures, `x86/` and `arm64/` among them) |
| `block/` | the block layer between filesystems and disk drivers (blk-mq) |
| `certs/` | the kernel's built-in keyring: certificates used to check signed modules |
| `crypto/` | the crypto API and the algorithms behind it |
| `Documentation/` | the kernel's documentation, written in reStructuredText |
| `drivers/` | device drivers, grouped by bus or class (`net/`, `gpu/`, `usb/`, `nvme/`, ...) |
| `fs/` | the VFS and every filesystem (`ext4/`, `btrfs/`, `proc/`, ...) |
| `include/` | headers shared by the whole kernel: `linux/`, `asm-generic/`, and `uapi/` for headers user space sees |
| `init/` | the code that brings the kernel up, `start_kernel()` in `init/main.c` |
| `io_uring/` | the io_uring asynchronous I/O interface |
| `ipc/` | System V IPC and POSIX message queues |
| `kernel/` | the core: scheduler (`sched/`), fork and exit, signals, timers, locking, modules, BPF |
| `lib/` | helper routines: strings, sorting, lists, checksums, compression |
| `mm/` | memory management: page allocator, slab allocator, page cache, virtual memory |
| `net/` | the network stack: sockets, IPv4, IPv6, netfilter, ... |
| `rust/` | Rust support: the `kernel` crate and bindings to the C side |
| `samples/` | small, working examples of kernel APIs (C and Rust) |
| `scripts/` | build-time helpers: Kconfig, modpost, `checkpatch.pl`, `get_maintainer.pl` |
| `security/` | the Linux Security Modules: SELinux, AppArmor, Landlock, ... |
| `sound/` | the ALSA sound subsystem and sound drivers |
| `tools/` | user-space tools that live with the kernel: `perf`, `bpftool`, `objtool`, the selftests |
| `usr/` | builds the initramfs that is linked into the kernel image |
| `virt/` | the architecture-independent part of KVM |

The files next to them:

| File | What it is |
|---|---|
| `Makefile` | the top Makefile; its first lines hold the version (`VERSION = 7`, `PATCHLEVEL = 4`) |
| `Kconfig`, `Kbuild` | the root of the configuration menu and of the build rules |
| `MAINTAINERS` | who looks after which files, and where to send patches |
| `COPYING`, `LICENSES/` | the GPL-2.0 license and the texts of every license named in SPDX tags |
| `CREDITS` | people who contributed significant work in the past |
| `README` | a short guide that points each kind of reader to the right documentation |

What changed since the book: `firmware/` is gone (firmware files now live in the separate `linux-firmware` repository), and `rust/`, `io_uring/`, `certs/` and `LICENSES/` are new. `Documentation/` used to be plain text; today it is about 4,000 `.rst` files that `make htmldocs` turns into the site at docs.kernel.org.

## Where the code is

Counting C, header, Rust and assembly files in a current tree shows where the weight is:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 250" role="img" aria-label="Share of source files per top-level directory: drivers 52 percent, arch 15 percent, include 10 percent, tools 8 percent, sound 4 percent, fs 3 percent, net 3 percent, all other directories together 5 percent.">
    <g class="node node--muted"><text x="60" y="16">drivers</text></g>
    <g class="node node--proc"><rect x="130" y="5" width="516" height="22" rx="4" /></g>
    <text class="edge-label" x="676" y="21">52%</text>
    <g class="node node--muted"><text x="60" y="46">arch</text></g>
    <g class="node node--call"><rect x="130" y="35" width="155" height="22" rx="4" /></g>
    <text class="edge-label" x="315" y="51">15%</text>
    <g class="node node--muted"><text x="60" y="76">include</text></g>
    <g class="node node--proc"><rect x="130" y="65" width="101" height="22" rx="4" /></g>
    <text class="edge-label" x="261" y="81">10%</text>
    <g class="node node--muted"><text x="60" y="106">tools</text></g>
    <g class="node node--muted"><rect x="130" y="95" width="81" height="22" rx="4" /></g>
    <text class="edge-label" x="241" y="111">8%</text>
    <g class="node node--muted"><text x="60" y="136">sound</text></g>
    <g class="node node--proc"><rect x="130" y="125" width="41" height="22" rx="4" /></g>
    <text class="edge-label" x="201" y="141">4%</text>
    <g class="node node--muted"><text x="60" y="166">fs</text></g>
    <g class="node node--proc"><rect x="130" y="155" width="33" height="22" rx="4" /></g>
    <text class="edge-label" x="193" y="171">3%</text>
    <g class="node node--muted"><text x="60" y="196">net</text></g>
    <g class="node node--proc"><rect x="130" y="185" width="26" height="22" rx="4" /></g>
    <text class="edge-label" x="186" y="201">3%</text>
    <g class="node node--muted"><text x="60" y="226">the rest</text></g>
    <g class="node node--ok"><rect x="130" y="215" width="48" height="22" rx="4" /></g>
    <text class="edge-label" x="208" y="231">5%</text>
  </svg>
  <figcaption>About 67,000 source files: half are drivers; the core (kernel, mm, ipc, init, ...) is in "the rest"</figcaption>
</figure>

Half the kernel is drivers, and most of a driver is code you will never run on your machine. The core that every system runs, `kernel/`, `mm/`, `fs/` and the generic parts of `net/` and `block/`, is a small fraction. That is good news: you can learn the core.

## How the pieces fit

Architecture-independent code calls into `arch/` through a fixed set of headers. A file includes `<linux/...>` for the generic interface and `<asm/...>` for the architecture's version, which the build maps to `arch/<arch>/include/asm/` (falling back to `include/asm-generic/`):

```
linux/
├── arch/x86/
│   ├── boot/            bzImage is linked here
│   ├── entry/           system call and interrupt entry
│   ├── include/asm/     what <asm/...> means on x86
│   └── kernel/          CPU setup, traps, x86 core code
├── include/
│   ├── linux/           <linux/...>: generic kernel headers
│   ├── asm-generic/     default <asm/...> versions
│   └── uapi/linux/      headers exported to user space
├── kernel/sched/        the scheduler (core.c, fair.c, ...)
├── mm/                  memory management (page_alloc.c, slub.c, ...)
└── fs/read_write.c      the read() and write() system calls
```

`uapi/` deserves a word: those headers define the system call ABI, so they are installed as `/usr/include/linux/` for user programs, and they must never change in a way that breaks a running program.

## Finding things

The tree is big, so learn to search it instead of browsing:

| Tool | Use it to |
|---|---|
| `git grep` | search the tracked files only, much faster than `grep -r` |
| `MAINTAINERS` | find the subsystem a file belongs to: its maintainers (`M:`), mailing list (`L:`), status (`S:`), git tree (`T:`) and files (`F:`) |
| `scripts/get_maintainer.pl -f FILE` | let the script read `MAINTAINERS` for you |
| `make tags` / `make cscope` | build an index so your editor can jump to definitions |
| `make compile_commands.json` | after a build, give `clangd` (and so most editors) the exact compiler flags per file |
| `Documentation/` | search it like code: `git grep -l kmalloc Documentation/` |

An entry in `MAINTAINERS` looks like this (shortened):

```
IO_URING
M:	Jens Axboe <axboe@kernel.dk>
L:	io-uring@vger.kernel.org
S:	Maintained
T:	git git://git.kernel.org/pub/scm/linux/kernel/git/axboe/linux.git
F:	include/linux/io_uring.h
F:	io_uring/
```

> **Note:** a function you can't find with `git grep name(` is often generated by a macro. System calls are the classic case: `read()` is defined as `SYSCALL_DEFINE3(read, ...)`, so search for that.

## Try it

These only read the source, so run them anywhere you cloned it (here a shallow clone of mainline from [Getting the source]({{ site.baseurl }}{% link _modules/19-01-getting-the-source.md %})):

```
$ cd ~/linux
$ head -5 Makefile
# SPDX-License-Identifier: GPL-2.0
VERSION = 7
PATCHLEVEL = 4
SUBLEVEL = 0
EXTRAVERSION =
$ git grep -n "SYSCALL_DEFINE3(read,"
fs/read_write.c:708:SYSCALL_DEFINE3(read, unsigned int, fd, char __user *, buf, size_t, count)
$ ./scripts/get_maintainer.pl -f io_uring/io_uring.c
Jens Axboe <axboe@kernel.dk> (maintainer:IO_URING)
io-uring@vger.kernel.org (open list:IO_URING)
$ ls -d arch/*/ | wc -l
21
```

During a merge window `SUBLEVEL` stays `0` and `EXTRAVERSION` is empty until `-rc1` sets it to `-rc1`, so the Makefile of a mainline clone may still show the last release.

> **Key idea:** `arch/` holds what differs per CPU, `include/` the shared interfaces, and the core lives in a few small directories (`kernel/`, `mm/`, `fs/`); half the tree is drivers. Search with `git grep` and ask `MAINTAINERS` who owns a file.
