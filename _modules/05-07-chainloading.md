---
title: "Chainloading"
order: 7
level: boot
summary: "Boot another operating system by having GRUB hand over to that system's own boot loader."
topics: ["chainloader", "dual boot", "menuentry"]
takeaways:
  - "Chainloading means GRUB runs another operating system's boot loader instead of loading a kernel."
  - "On BIOS/MBR you need it because there is only one MBR; on UEFI loaders usually sit side by side and the firmware menu picks one."
  - "A Windows entry needs `insmod chain`, `insmod ntfs`, `set root=(hd0,3)` and `chainloader +1`."
  - "`chainloader +1` loads the first sector of the GRUB root partition and runs it."
---

## Handing over to another loader

For Linux, a GRUB entry loads a kernel. For another operating system, GRUB can instead load and run **that system's own boot loader** from a given partition. This is **chainloading**.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="From the GRUB menu, the Ubuntu entry loads a Linux kernel and initrd. The Windows entry uses chainloader plus one to run the Windows boot loader from its partition, which then starts Windows.">
    <defs><marker id="chain-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M105 65L148 37" marker-end="url(#chain-head)" />
    <path class="edge" d="M105 85L148 113" marker-end="url(#chain-head)" />
    <path class="edge" d="M320 35H468" marker-end="url(#chain-head)" />
    <path class="edge" d="M320 115H468" marker-end="url(#chain-head)" />
    <path class="edge" d="M620 115H663" marker-end="url(#chain-head)" />
    <text class="edge-label" x="394" y="25">linux, initrd</text>
    <text class="edge-label" x="394" y="105">chainloader +1</text>
    <g class="node node--ok"><rect x="5" y="55" width="100" height="40" rx="8" /><text x="55" y="75">GRUB</text></g>
    <g class="node node--muted"><rect x="150" y="15" width="170" height="40" rx="8" /><text x="235" y="35">entry "Ubuntu"</text></g>
    <g class="node node--muted"><rect x="150" y="95" width="170" height="40" rx="8" /><text x="235" y="115">entry "Windows"</text></g>
    <g class="node node--call"><rect x="470" y="15" width="150" height="40" rx="8" /><text x="545" y="35">Linux kernel</text></g>
    <g class="node node--proc"><rect x="470" y="95" width="150" height="40" rx="8" /><text x="545" y="115">Windows loader</text></g>
    <g class="node node--proc"><rect x="665" y="95" width="90" height="40" rx="8" /><text x="710" y="115">Windows</text></g>
  </svg>
  <figcaption>GRUB doesn't start Windows itself; it starts the loader that does</figcaption>
</figure>

When do you need it?

| Setup | Chainloading? |
|---|---|
| UEFI | rarely: several boot loaders can sit side by side in the EFI partition, and the firmware menu picks one |
| BIOS/MBR | yes: there is only one MBR, so GRUB has to pass control on |
| UEFI with an old MBR-style loader on a partition | yes |

## The menu entry

Add the entry with `custom.cfg` or `40_custom` (see [GRUB]({{ site.baseurl }}{% link _modules/05-05-grub.md %})). Windows on the third partition of the first disk:

```
menuentry "Windows" {
    insmod chain
    insmod ntfs
    set root=(hd0,3)
    chainloader +1
}
```

| Line | Meaning |
|---|---|
| `insmod chain` | load GRUB's chainloading module |
| `insmod ntfs` | let GRUB read the partition's filesystem |
| `set root=(hd0,3)` | the GRUB root: disk 0, partition 3 |
| `chainloader +1` | load the **first sector** of that partition and run it |

`chainloader` can also take a file instead of a sector: `chainloader /io.sys` runs the old MS-DOS loader (with `insmod fat` instead of `ntfs`).

> **Key idea:** chainloading means GRUB runs another boot loader instead of a kernel. `chainloader +1` starts whatever sits in the first sector of the GRUB root partition.
