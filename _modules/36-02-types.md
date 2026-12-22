---
title: "Types"
order: 2
level: portability
summary: "Word size and data models, what long and pointers hold, opaque and fixed-size types, UAPI types, and why char is unsigned everywhere now."
topics: ["LP64", "u32 / __u32", "opaque types", "-funsigned-char"]
takeaways:
  - "Linux is either ILP32 or LP64, so `unsigned long` is as wide as a pointer; you may store an address in it, never in an `int`."
  - "Opaque types such as `pid_t`, `gfp_t` and `atomic_t` have meaning, not width: do not assume their size or do arithmetic on them."
  - "Use `u8` to `u64` when the width matters, and `__u32` and friends in UAPI headers; never put a `long` in a UAPI struct."
  - "`u64` is `unsigned long long` everywhere, so `%llu` prints it on every architecture."
  - "Plain `char` is unsigned in kernel code on every architecture (`-funsigned-char`), so `c < 0` is always false."
---

## Word size

The **word size** is how many bits the CPU handles at once: the width of its general registers and of a pointer. 32-bit x86 and 32-bit ARM have 32; x86-64 and arm64 have 64. The C compiler maps `int`, `long` and pointers onto that width, and each platform picks a **data model**. Linux uses the same two everywhere:

<figure class="flow" style="--w: 560px">
  <svg viewBox="0 0 560 382" role="img" aria-label="Sizes in bytes. char is 1, short is 2 and int is 4 on both models. long is 4 bytes on ILP32 and 8 on LP64. long long is 8 on both. A pointer is 4 bytes on ILP32 and 8 on LP64.">
    <text class="edge-label" x="180" y="14">size in bytes</text>
    <text class="edge-label" x="60" y="58">char</text>
    <g class="node node--proc"><rect x="120" y="34" width="50" height="22" rx="4" /><text x="145" y="45">1</text></g>
    <g class="node node--call"><rect x="120" y="60" width="50" height="22" rx="4" /><text x="145" y="71">1</text></g>
    <text class="edge-label" x="60" y="116">short</text>
    <g class="node node--proc"><rect x="120" y="92" width="100" height="22" rx="4" /><text x="170" y="103">2</text></g>
    <g class="node node--call"><rect x="120" y="118" width="100" height="22" rx="4" /><text x="170" y="129">2</text></g>
    <text class="edge-label" x="60" y="174">int</text>
    <g class="node node--proc"><rect x="120" y="150" width="200" height="22" rx="4" /><text x="220" y="161">4</text></g>
    <g class="node node--call"><rect x="120" y="176" width="200" height="22" rx="4" /><text x="220" y="187">4</text></g>
    <text class="edge-label" x="60" y="232">long</text>
    <g class="node node--proc"><rect x="120" y="208" width="200" height="22" rx="4" /><text x="220" y="219">4</text></g>
    <g class="node node--call"><rect x="120" y="234" width="400" height="22" rx="4" /><text x="320" y="245">8</text></g>
    <text class="edge-label" x="60" y="290">long long</text>
    <g class="node node--proc"><rect x="120" y="266" width="400" height="22" rx="4" /><text x="320" y="277">8</text></g>
    <g class="node node--call"><rect x="120" y="292" width="400" height="22" rx="4" /><text x="320" y="303">8</text></g>
    <text class="edge-label" x="60" y="348">pointer</text>
    <g class="node node--proc"><rect x="120" y="324" width="200" height="22" rx="4" /><text x="220" y="335">4</text></g>
    <g class="node node--call"><rect x="120" y="350" width="400" height="22" rx="4" /><text x="320" y="361">8</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>ILP32 (32-bit Linux) <span class="flow-key flow-key--call"></span>LP64 (64-bit Linux)</figcaption>
</figure>

| Model | Used by | `int` | `long` | pointer |
|---|---|---|---|---|
| **ILP32** | all 32-bit Linux | 32 | 32 | 32 |
| **LP64** | all 64-bit Linux | 32 | 64 | 64 |

The name lists the types that are wider than 32 bits. Windows 64-bit differs (LLP64: `long` stays 32), which is why code ported from Windows gets surprised. On Linux the rule is simple and the kernel relies on it: **`unsigned long` is as wide as a pointer**. `include/uapi/asm-generic/bitsperlong.h` defines `__BITS_PER_LONG` from the compiler's own sizes, and `BITS_PER_LONG` (`include/asm-generic/bitsperlong.h`) gives the kernel the same number. You may store an address in an `unsigned long`; you may not store one in an `int`.

## Opaque types

Some values have a meaning, not a width: a process ID, an allocation flag, an atomic counter. The kernel gives them their own names:

| Type | Defined in | Why opaque |
|---|---|---|
| `pid_t` | `include/linux/types.h` (an `int` underneath) | width may change per architecture or release |
| `gfp_t` | `include/linux/types.h`, an `unsigned int` marked `__bitwise` | sparse flags any mix with plain integers |
| `atomic_t` | `include/linux/types.h`, a struct holding one `int` | only the `atomic_*()` functions may touch it |
| `size_t`, `ssize_t` | `include/linux/types.h` | sizes in memory; as wide as a pointer |

Three rules for opaque types:

1. Don't assume what's underneath. Never print a `pid_t` as if it were a `long`; use the format the kernel documents.
2. Don't convert them to another type to do arithmetic, except through the type's own API.
3. Don't depend on the size. It can change without notice, and code that did would break.

`size_t` is for byte counts and `ssize_t` for a count or a negative error. Both match a pointer in width, so a `size_t` fits any object in memory.

## Fixed-size types

When a width matters, say which one. Data on disk, registers, wire formats and hardware descriptors all have a layout that doesn't change with the CPU:

| Kernel type | Bits | UAPI type |
|---|---|---|
| `u8`, `s8` | 8 | `__u8`, `__s8` |
| `u16`, `s16` | 16 | `__u16`, `__s16` |
| `u32`, `s32` | 32 | `__u32`, `__s32` |
| `u64`, `s64` | 64 | `__u64`, `__s64` |

They come from `include/uapi/asm-generic/int-ll64.h`, with the plain names in `include/asm-generic/int-ll64.h`. "ll64" means `u64` is `unsigned long long` on every architecture, so one `printk` format, `%llu`, prints it everywhere.

The two spellings exist because headers under `include/uapi/` are copied to user space. They can't use `u32`, a name that would collide with the program's own, so they use the double-underscore `__u32`. Structures you pass to user space, such as ioctl arguments, use them, and so should any new UAPI struct. Also pick sizes that don't change: never put a `long` into a UAPI struct, because 32-bit programs on a 64-bit kernel disagree with it.

## Is char signed?

The C standard leaves it open whether plain `char` is signed. x86 compilers choose signed; arm64 and PowerPC choose unsigned. The book tells you never to assume either.

Today the choice is made for you. The top `Makefile` has:

```
KBUILD_CFLAGS += -funsigned-char
```

So in kernel code plain `char` is **unsigned on every architecture**, and a comparison like `c < 0` is always false. The old rule still helps readers: use `signed char` or `s8` when you need negative values, and `u8` for raw bytes.

> **Note:** this flag applies only to the kernel's own build. A user-space program on x86 still gets a signed `char`.

## Try it

Check word size and model from user space:

```
$ getconf LONG_BIT
64
$ python3 -c 'import ctypes; print(ctypes.sizeof(ctypes.c_long), ctypes.sizeof(ctypes.c_void_p), ctypes.sizeof(ctypes.c_int))'
8 8 4
```

Plain `char` in user space depends on the machine. This program returns 1 if `char` is unsigned:

```
$ printf 'char c=200; int main(){return c>100;}' > c.c && gcc -o c c.c && ./c; echo $?
1
```

You get `1` on arm64 and `0` on x86-64. To see which flag the kernel uses, look in its tree (your lab VM, [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})): `grep -n funsigned-char Makefile` prints `613:KBUILD_CFLAGS += -funsigned-char`.

> **Key idea:** On Linux `long` and pointers are the same width, but nothing else about a type's size is free: use `u8` to `u64` (or `__u32` in UAPI) when the width matters, and remember that plain `char` is unsigned in kernel code.
