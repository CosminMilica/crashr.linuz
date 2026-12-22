---
title: "Alignment"
order: 3
level: portability
summary: "Natural alignment, what unaligned access costs on each CPU, get_unaligned(), __packed and __aligned, and how field order changes struct size."
topics: ["alignment", "get_unaligned()", "__packed", "pahole"]
takeaways:
  - "Data is naturally aligned when its address is a multiple of its size; casting an odd address to `u32 *` is a bug."
  - "x86 tolerates unaligned loads, but other CPUs trap and the kernel either fixes it up slowly or sends `SIGBUS`."
  - "Use `get_unaligned()` and `put_unaligned()`; they compile to a plain load where the CPU allows it."
  - "`__packed` forces byte-wise access on strict CPUs, so use it only where an outside layout dictates it."
  - "Order struct fields from largest to smallest to cut padding, and guard a fixed layout with `static_assert(sizeof(...))`."
---

## Natural alignment

A piece of data is **naturally aligned** when its address is a multiple of its size. A 4-byte `u32` belongs at 0, 4, 8, ...; an 8-byte `u64` at 0, 8, 16, ... The compiler does this for you for every variable and every struct member, so ordinary code never sees the problem.

You meet it in two places: when you turn a byte buffer into a pointer of a wider type, and when you lay out a struct.

```c
/* simplified: reading a 32-bit field from a packet buffer */
u8 *buf = packet_data;
u32 len = *(u32 *)(buf + 1);        /* WRONG: buf + 1 is not 4-aligned */
```

The cast tells the compiler "this address is 4-aligned", and the compiler may then use an instruction that needs it.

## What the CPU does

| CPU | An unaligned 4-byte load |
|---|---|
| x86 | works, a little slower when it crosses a cache line |
| arm64 | works for normal memory, but may fault for some instruction types and for device memory |
| older ARM, MIPS, SPARC, some RISC-V | traps; the kernel either fixes it up slowly or sends `SIGBUS` |
| Alpha | traps |

So code that "works on my x86 laptop" may crash on another board. Even where the hardware tolerates it, a fix-up in the trap handler is far slower than a normal load. `Documentation/core-api/unaligned-memory-access.rst` lists what each port does.

The fix is one macro pair from `include/linux/unaligned.h`:

```c
/* simplified */
u32 len = get_unaligned((u32 *)(buf + 1));
put_unaligned(len, (u32 *)(buf + 1));
```

On CPUs that handle unaligned access they compile to a plain load. On the others they read byte by byte. The same header has fixed-order variants, `get_unaligned_le32()` and `get_unaligned_be16()`, which also swap bytes; they are the right tool for parsing a network or file header (see [Byte order]({{ site.baseurl }}{% link _modules/36-04-byte-order.md %})).

> **Note:** older code includes `<asm/unaligned.h>`. In this tree the header is `include/linux/unaligned.h`.

## Telling the compiler

| Attribute | Defined in | Effect |
|---|---|---|
| `__aligned(n)` | `include/linux/compiler_attributes.h` | align the variable or type to `n` bytes |
| `__packed` | same file | no padding between members, and the struct itself has alignment 1 |

`__aligned()` is how you put a hot struct on a cache line, or give a buffer the alignment DMA needs. `__packed` is for layouts that are fixed from outside, such as a hardware register block or a wire header. The price: the compiler must assume any member can be unaligned, so on strict CPUs every access becomes byte-wise. Use it only where the layout is dictated, and prefer fields that are already naturally aligned.

## Padding and field order

Without `__packed`, the compiler inserts **padding** so each member is aligned, and rounds the whole struct up to the alignment of its largest member. The order you write the fields in decides how much padding you get:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 175" role="img" aria-label="Two layouts of the same three fields on a 64-bit machine. Ordered char, long, char the struct takes 24 bytes with 14 bytes of padding. Ordered long, char, char it takes 16 bytes with 6 bytes of padding.">
    <text class="edge-label" x="32" y="58">bad</text>
    <text class="edge-label" x="32" y="138">good</text>
    <text class="edge-label" x="70" y="30">0</text>
    <text class="edge-label" x="278" y="30">8</text>
    <text class="edge-label" x="486" y="30">16</text>
    <text class="edge-label" x="694" y="30">24</text>
    <text class="edge-label" x="278" y="106">offset in bytes, one cell per byte</text>
    <g class="node node--proc"><rect x="70" y="40" width="26" height="34" rx="4" /><text x="83" y="57">a</text></g>
    <g class="node node--muted"><rect x="96" y="40" width="182" height="34" rx="4" /><text x="187" y="57">pad 7</text></g>
    <g class="node node--call"><rect x="278" y="40" width="208" height="34" rx="4" /><text x="382" y="57">long b</text></g>
    <g class="node node--proc"><rect x="486" y="40" width="26" height="34" rx="4" /><text x="499" y="57">c</text></g>
    <g class="node node--muted"><rect x="512" y="40" width="182" height="34" rx="4" /><text x="603" y="57">pad 7</text></g>
    <g class="node node--call"><rect x="70" y="120" width="208" height="34" rx="4" /><text x="174" y="137">long b</text></g>
    <g class="node node--proc"><rect x="278" y="120" width="26" height="34" rx="4" /><text x="291" y="137">a</text></g>
    <g class="node node--proc"><rect x="304" y="120" width="26" height="34" rx="4" /><text x="317" y="137">c</text></g>
    <g class="node node--muted"><rect x="330" y="120" width="156" height="34" rx="4" /><text x="408" y="137">pad 6</text></g>
    <text class="edge-label" x="730" y="58">24 B</text>
    <text class="edge-label" x="522" y="138">16 B</text>
  </svg>
  <figcaption>Same fields, same data: reordering saves a third of the space</figcaption>
</figure>

On a 64-bit machine `long` needs 8-byte alignment. Put a `char` before it and 7 bytes are wasted; put one after it and the struct needs 7 more to end on a multiple of 8. Order fields from the largest to the smallest, and the holes mostly disappear. Kernel structs that are allocated by the million are ordered with care, and hot ones also group the fields used together onto one cache line.

## Guarding the layout

If a layout is part of an interface, make the compiler check it. Two macros, both from `include/linux/build_bug.h`:

| Macro | Use |
|---|---|
| `static_assert(expr)` | a wrapper around C11 `_Static_assert`; usable at file scope |
| `BUILD_BUG_ON(cond)` | breaks the build if `cond` is true; use inside functions |

```c
/* simplified: a UAPI struct must be the same size on 32 and 64 bit */
struct hdr { __u32 magic; __u16 len; __u16 flags; __u64 cookie; };
static_assert(sizeof(struct hdr) == 16);
```

A stray `long` or a changed field order then fails at compile time, not in a customer's hands.

## Try it

You can see padding without a kernel. In your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})), install `dwarves` (it ships `pahole`) and compile the two structs from the figure with debug info:

```
$ cat d.c
struct bad  { char a; long b; char c; };
struct good { long b; char a; char c; };
struct bad x; struct good y;
$ gcc -g -c d.c && pahole -C bad d.o
struct bad {
	char                       a;                    /*     0     1 */

	/* XXX 7 bytes hole, try to pack */

	long int                   b;                    /*     8     8 */
	char                       c;                    /*    16     1 */

	/* size: 24, cachelines: 1, members: 3 */
	/* sum members: 10, holes: 1, sum holes: 7 */
	/* padding: 7 */
	/* last cacheline: 24 bytes */
};
```

Run `pahole -C good d.o` and you get `size: 16`. On a kernel built with BTF, `pahole -C task_struct vmlinux` shows the same view of the real structure, with every hole marked.

> **Key idea:** Access data at its natural alignment, use `get_unaligned()` when a buffer can't promise it, and order struct fields from large to small; let `static_assert()` guard any layout you can't afford to change.
