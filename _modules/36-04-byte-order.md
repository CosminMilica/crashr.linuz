---
title: "Byte order"
order: 4
level: portability
summary: "Little and big endian, which architectures use which, the cpu_to_le32() family, __le32 and __be32 checked by sparse, and network byte order."
topics: ["endianness", "cpu_to_le32()", "__be32", "sparse"]
takeaways:
  - "Little-endian stores the least significant byte first; x86 and arm64 are little, s390 is big, and some let you choose."
  - "Data has a defined byte order and the CPU a native one: convert at the edge with `cpu_to_le32()` and `be32_to_cpu()`."
  - "`cpu_to_le32(x)` is just `x` on a little-endian machine, so the correct call costs nothing where it is not needed."
  - "Network byte order is big-endian; `get_unaligned_le32()` reads a field at any address and swaps as needed."
  - "Declare fixed-order fields as `__le32` or `__be32`: sparse (`make C=1`) then flags a missing conversion."
---

## Two ways to store a number

A 32-bit value is four bytes. Which byte goes at the lowest address? That's the machine's **byte order**, or endianness:

<figure class="flow" style="--w: 560px">
  <svg viewBox="0 0 560 160" role="img" aria-label="The 32-bit value 0x12345678 stored at an address. Little-endian stores the bytes 78, 56, 34, 12 at increasing addresses, so the least significant byte comes first. Big-endian stores 12, 34, 56, 78, so the most significant byte comes first.">
    <text class="edge-label" x="70" y="34">address</text>
    <text class="edge-label" x="70" y="78">little-endian</text>
    <text class="edge-label" x="70" y="128">big-endian</text>
    <text class="edge-label" x="180" y="34" text-anchor="middle">+0</text>
    <text class="edge-label" x="240" y="34" text-anchor="middle">+1</text>
    <text class="edge-label" x="300" y="34" text-anchor="middle">+2</text>
    <text class="edge-label" x="360" y="34" text-anchor="middle">+3</text>
    <g class="node node--proc"><rect x="150" y="60" width="60" height="36" rx="4" /><text x="180" y="78">78</text></g>
    <g class="node node--proc"><rect x="210" y="60" width="60" height="36" rx="4" /><text x="240" y="78">56</text></g>
    <g class="node node--proc"><rect x="270" y="60" width="60" height="36" rx="4" /><text x="300" y="78">34</text></g>
    <g class="node node--proc"><rect x="330" y="60" width="60" height="36" rx="4" /><text x="360" y="78">12</text></g>
    <g class="node node--call"><rect x="150" y="110" width="60" height="36" rx="4" /><text x="180" y="128">12</text></g>
    <g class="node node--call"><rect x="210" y="110" width="60" height="36" rx="4" /><text x="240" y="128">34</text></g>
    <g class="node node--call"><rect x="270" y="110" width="60" height="36" rx="4" /><text x="300" y="128">56</text></g>
    <g class="node node--call"><rect x="330" y="110" width="60" height="36" rx="4" /><text x="360" y="128">78</text></g>
    <text class="edge-label" x="480" y="78">low byte first</text>
    <text class="edge-label" x="480" y="128">high byte first</text>
  </svg>
  <figcaption>The value is the same; only the order of its bytes in memory differs</figcaption>
</figure>

| Order | First byte in memory | Name's origin |
|---|---|---|
| **little-endian** | least significant | the "little end" comes first |
| **big-endian** | most significant | the "big end" comes first |

Neither is better. What matters is that both exist, and that data crossing a boundary (a disk, a network, a device register) has to be read in the order it was written.

## Who uses what

Check `Kconfig` in the tree for the real picture:

| Order | Architectures |
|---|---|
| little only | x86, riscv, loongarch, and arm64 (this tree has no big-endian option for it) |
| big only | s390, m68k, parisc, sparc, openrisc |
| you choose at build time | arm, mips, powerpc, sh, xtensa, microblaze (`CPU_BIG_ENDIAN` or `CPU_LITTLE_ENDIAN`) |

Little-endian has won on desktops, phones and clouds, so most hardware you meet is little. But big-endian is alive in IBM Z mainframes, and a driver written only on x86 will break there. The generic headers decide through `__LITTLE_ENDIAN` or `__BIG_ENDIAN`, set in `include/uapi/linux/byteorder/little_endian.h` and `big_endian.h`.

## Converting

Rule: data has a **defined** byte order, and the CPU has a **native** one. Convert at the edge, in these macros from `include/linux/byteorder/generic.h`:

| Macro | Meaning |
|---|---|
| `cpu_to_le16()`, `cpu_to_le32()`, `cpu_to_le64()` | native to little-endian |
| `le32_to_cpu()` and friends | little-endian to native |
| `cpu_to_be16()`, `cpu_to_be32()`, `be32_to_cpu()` | the same for big-endian |
| `get_unaligned_le32()`, `put_unaligned_be16()` | read or write a field in a buffer at any address (`include/linux/unaligned.h`) |

On a little-endian machine `cpu_to_le32(x)` is `x`, with no code at all (`include/uapi/linux/byteorder/little_endian.h`). On a big-endian one it calls `__swab32()`, which swaps the bytes. So the right call costs nothing where it isn't needed.

```c
/* simplified: write a header in little-endian, as a disk format expects */
hdr->magic = cpu_to_le32(0x4c494e58);
hdr->len   = cpu_to_le16(len);
```

**Network byte order** is big-endian. User space knows it as `htonl()` and `ntohs()`; the kernel has the same names, but also `cpu_to_be32()` and friends, which are clearer about what the data is. IP, TCP and the other Internet protocols put every multi-byte field in big-endian.

## Let sparse check it

It is easy to forget a conversion, and the bug shows only on a machine with the other order. So the kernel gives byte-ordered fields their own types in `include/uapi/linux/types.h`:

| Type | Holds |
|---|---|
| `__le16`, `__le32`, `__le64` | a little-endian value |
| `__be16`, `__be32`, `__be64` | a big-endian value |

They are plain integers underneath, marked `__bitwise`. To the C compiler they are ordinary numbers; to **sparse**, the kernel's static checker, they are a different type from `u32`. Assigning a `__be32` to a `u32`, comparing them, or doing arithmetic on one is a warning. Only the conversion macros, which carry the `__force` cast, are allowed to change the type.

```c
/* struct iphdr, include/uapi/linux/ip.h: tot_len is a __be16 */
u16 len = iph->tot_len;              /* sparse: incorrect type in initializer */
u16 len = be16_to_cpu(iph->tot_len); /* correct */
```

Use these types for every field that has a fixed order: registers, descriptors, on-disk structs, packet headers. You run the checker with `make C=1` (only the files that were rebuilt) or `make C=2` (all of them); see `Documentation/dev-tools/sparse.rst`. Sparse needs to be installed in your lab VM.

> **Note:** a byte order is not a bit order. Bit fields in a struct are laid out in the order of the CPU, which is why headers such as `struct iphdr` use `#if defined(__LITTLE_ENDIAN_BITFIELD)` to declare them twice.

## Try it

Read four bytes both ways with `od`. The input is the same, and your CPU says which value it makes:

```
$ printf '\x01\x00\x00\x00' | od -An -tu4
          1
$ printf '\x12\x34\x56\x78' | od -An -tx4
 78563412
```

On a little-endian CPU the first prints 1 and the second `78563412`: the bytes `12 34 56 78` are read with the first byte as the lowest one. On a big-endian one you would get 16777216 and `12345678`. Check your machine:

```
$ lscpu | grep -E 'Byte Order|Architecture'
Architecture:                            aarch64
Byte Order:                              Little Endian
```

In your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})), `grep -c __be32 include/uapi/linux/ip.h` in the source tree shows how many fields of the IP header are marked as big-endian.

> **Key idea:** Data has a fixed byte order and the CPU has its own; convert with `cpu_to_le32()` and `be32_to_cpu()` where they meet, and declare such fields as `__le32` or `__be32` so sparse catches the mistakes.
