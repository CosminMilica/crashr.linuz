---
title: "Address spaces"
order: 1
level: address-space
summary: "Every process sees one flat, private range of virtual addresses. How it splits between user and kernel, how it is laid out, and what ASLR shuffles."
topics: ["virtual memory", "address space", "ASLR", "5-level paging"]
takeaways:
  - "Each process has a private, flat, sparse virtual range; touching an unmapped address gives `SIGSEGV`."
  - "The top half of the 64-bit space is the kernel, mapped identically in every process, so system calls need no page-table switch."
  - "A typical layout is text, data, heap (`brk()`), mmap area (top-down), stack and `[vdso]`."
  - "Pages are filled in on first touch, not when the mapping is made."
  - "ASLR moves stack, mmap base and vDSO on every `execve()`; `randomize_va_space` 2 also randomises the heap start."
---

## One flat range per process

A program never sees physical RAM. It sees **virtual addresses**: pointers from 0 up to some limit, all its own. The MMU, the CPU's memory management unit, translates each one to a physical page on every access, using tables the kernel keeps (see [Page tables]({{ site.baseurl }}{% link _modules/32-06-page-tables.md %})).

Three properties follow:

| Property | What it buys you |
|---|---|
| **private** | two processes can both use address `0x400000` and get different memory |
| **flat** | no segments to juggle: one number is one byte |
| **sparse** | a 47-bit range is mostly empty; only the parts the kernel *mapped* are valid |

Touch an address that nothing maps and you get a page fault the kernel can't satisfy: `SIGSEGV`. The ranges that are valid are called areas, covered in [VMAs]({{ site.baseurl }}{% link _modules/32-03-vmas.md %}).

The pages behind those addresses come from the allocator in [Pages & folios]({{ site.baseurl }}{% link _modules/29-01-pages-and-folios.md %}). The kernel does not give out all of them at once: it fills a mapping in on first touch.

## User half, kernel half

The 64-bit address is far wider than any CPU implements. x86-64 uses 48 bits (57 with 5-level paging) and requires the top bits to repeat bit 47 (or 56): a **canonical** address. That cuts the space in two, with a huge hole in the middle:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 90" role="img" aria-label="The 64-bit address range on x86-64. The lowest 128 TiB, from 0 to 00007fffffffffff, is user space and is different for each process. A huge non-canonical hole follows. The top 128 TiB, from ffff800000000000 up, is kernel space and is shared by all processes.">
    <g class="node node--proc"><rect x="1" y="10" width="266" height="70" rx="8" /><text x="134" y="28">user space, 128 TiB</text><text x="134" y="46">different per process</text><text x="134" y="64">0 to 00007fff...</text></g>
    <g class="node node--muted"><rect x="273" y="10" width="170" height="70" rx="8" /><text x="358" y="28">non-canonical</text><text x="358" y="46">hole, never valid</text></g>
    <g class="node node--call"><rect x="449" y="10" width="270" height="70" rx="8" /><text x="584" y="28">kernel space, 128 TiB</text><text x="584" y="46">same in every process</text><text x="584" y="64">ffff8000... to ffff...</text></g>
  </svg>
  <figcaption>x86-64 with 4-level paging. With 5-level paging the halves are 64 PiB each and the hole is smaller</figcaption>
</figure>

The kernel half is the same in every process, so a system call or interrupt can run without switching page tables. Its map is in `Documentation/arch/x86/x86_64/mm.rst`: the direct mapping of all RAM, `vmalloc` space ([vmalloc]({{ site.baseurl }}{% link _modules/29-06-vmalloc.md %})), the page-frame array, the kernel image and modules.

The limit is set in `arch/x86/include/asm/page_64_types.h`: `__VIRTUAL_MASK_SHIFT` is 47, or 56 when `pgtable_l5_enabled()`. User space is that many bits, so the top user address is `TASK_SIZE_MAX`. A process only gets addresses above 47 bits if it asks: a `mmap()` hint above 47 bits opts in, so old programs that stash flags in pointer bits keep working.

arm64 is similar but selectable: `CONFIG_ARM64_VA_BITS` picks between 36 and 52 bits (48 is the common choice), and user and kernel use two separate page-table roots, one per half, instead of one tree with a hole.

> **Note:** the book is 32-bit and gives user space 3 GiB, kernel 1 GiB. That split is gone on 64-bit: both halves are enormous.

## What is inside

Low to high, a typical 64-bit program looks like this:

<figure class="flow" style="--w: 460px">
  <svg viewBox="0 0 460 330" role="img" aria-label="Typical process address space from low to high addresses: text, data, bss, heap growing up, a large gap, shared libraries and other mmap regions, the stack growing down, the vvar and vdso pages, then the kernel above.">
    <defs><marker id="as-lay-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="1" width="250" height="34" rx="8" /><text x="126" y="18">kernel (above)</text></g>
    <g class="node node--muted"><rect x="1" y="41" width="250" height="34" rx="8" /><text x="126" y="58">[vvar] [vdso]</text></g>
    <g class="node node--proc"><rect x="1" y="81" width="250" height="34" rx="8" /><text x="126" y="98">stack</text></g>
    <g class="node node--ok"><rect x="1" y="121" width="250" height="34" rx="8" /><text x="126" y="138">mmap area: libc, ld.so</text></g>
    <g class="node node--muted"><rect x="1" y="161" width="250" height="34" rx="8" /><text x="126" y="178">gap</text></g>
    <g class="node node--proc"><rect x="1" y="201" width="250" height="34" rx="8" /><text x="126" y="218">heap [heap]</text></g>
    <g class="node node--proc"><rect x="1" y="241" width="250" height="34" rx="8" /><text x="126" y="258">data + bss</text></g>
    <g class="node node--proc"><rect x="1" y="281" width="250" height="34" rx="8" /><text x="126" y="298">text (program code)</text></g>
    <path class="edge" d="M271 84V112" marker-end="url(#as-lay-head)" />
    <text class="edge-label" x="350" y="98">grows down</text>
    <path class="edge" d="M271 232V204" marker-end="url(#as-lay-head)" />
    <text class="edge-label" x="350" y="218">grows up (brk)</text>
    <text class="edge-label" x="350" y="298">low addresses</text>
  </svg>
  <figcaption>High addresses at the top. Each box is one or more VMAs</figcaption>
</figure>

| Region | What it holds | Where it comes from |
|---|---|---|
| text | the program's code, read-only and executable | mapped from the ELF file |
| data, bss | initialised and zero-filled globals | file-backed, and anonymous for bss |
| heap | `malloc` memory for small requests | grows with `brk()` |
| mmap area | shared libraries, big `malloc`s, thread stacks, mapped files | `mmap()`, placed top-down from `mm->mmap_base` |
| stack | the main thread's stack | set up by `execve()`, grows down on demand |
| `[vvar]`, `[vdso]` | a small kernel-provided library and its data, so `clock_gettime()` needs no system call | mapped by the kernel at `execve()` |

`execve()` builds this layout (see [fork & copy-on-write]({{ site.baseurl }}{% link _modules/20-05-fork.md %}) for how the process got there). The mmap area starts just below the stack and grows toward the heap.

## Randomised on purpose

Attackers like fixed addresses. **ASLR** (address-space layout randomisation) shifts the stack, the mmap base, the vDSO and, with PIE binaries, the program itself by a random amount on every `execve()`. For x86-64 the code is in `arch/x86/mm/mmap.c`.

`/proc/sys/kernel/randomize_va_space` controls it:

| Value | Randomises |
|---|---|
| `0` | nothing (also what `setarch -R` does for one command) |
| `1` | mmap base, stack, vDSO |
| `2` | all of the above plus the heap start: the usual default |

## Try it

Your shell's own layout; the heap, libraries, `[vvar]`, `[vdso]` and `[stack]` all show up. This output is from an arm64 machine; on x86-64 the addresses look like `7f...`:

```
$ cat /proc/self/maps | tail -6
ffffa5964000-ffffa5966000 rw-p 00000000 00:00 0
ffffa5966000-ffffa596a000 r--p 00000000 00:00 0                          [vvar]
ffffa596a000-ffffa596c000 r-xp 00000000 00:00 0                          [vdso]
ffffa596c000-ffffa596e000 r--p 0002e000 00:71 91231                      /usr/lib/aarch64-linux-gnu/ld-linux-aarch64.so.1
ffffa596e000-ffffa5970000 rw-p 00030000 00:71 91231                      /usr/lib/aarch64-linux-gnu/ld-linux-aarch64.so.1
ffffeebab000-ffffeebcc000 rw-p 00000000 00:00 0                          [stack]
```

Check ASLR, then run the same command twice and compare the stack address:

```
$ cat /proc/sys/kernel/randomize_va_space
2
$ for i in 1 2; do grep stack /proc/self/maps; done
7ffd4f1d9000-7ffd4f1fa000 rw-p 00000000 00:00 0                          [stack]
7ffc8a6a2000-7ffc8a6c3000 rw-p 00000000 00:00 0                          [stack]
```

> **Key idea:** each process owns a private, sparse 47-bit (or 56-bit) virtual range, with the kernel mapped identically in the top half. The layout is text, data, heap, mmap area, stack and vDSO, and ASLR moves most of the pieces on every `execve()`.
