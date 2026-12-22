---
title: "Boot loaders"
order: 4
level: boot
summary: "How a boot loader reads the kernel from disk before any driver runs, what it can do, and which ones exist."
topics: ["BIOS", "UEFI", "LBA", "efibootmgr"]
takeaways:
  - "A boot loader loads the kernel and its parameters, but it must read the disk before any kernel driver exists."
  - "It reads raw blocks through the BIOS or UEFI firmware, and carries small filesystem code of its own."
  - "A list from `efibootmgr`, or an existing `/sys/firmware/efi`, means you booted with UEFI."
  - "A boot loader lets you pick kernels or parameter sets, edit them by hand for repair, and dual boot."
  - "GRUB is the near-universal Linux boot loader for both BIOS and UEFI."
---

## The chicken-and-egg problem

A **boot loader** has one job: load the kernel into memory and start it with its parameters. To do that it must answer two questions:

- Where is the kernel?
- Which parameters go with it?

Both answers usually sit in a file on the root filesystem. But reading filesystems and driving disks is the **kernel's** job, and the kernel isn't running yet. So how does the boot loader read the disk?

<figure class="flow flow--layers" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="During boot, the boot loader reads the disk through the BIOS or UEFI firmware using LBA, which is slow. Once running, the kernel reads the disk with its own fast drivers.">
    <defs><marker id="loader-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="10" width="760" height="86" rx="10" />
    <rect class="band" x="0" y="106" width="760" height="86" rx="10" />
    <text class="band-label" x="16" y="53">During boot</text>
    <text class="band-label" x="16" y="149">Once running</text>
    <path class="edge" d="M320 53H408" marker-end="url(#loader-head)" />
    <path class="edge" d="M570 53H658" marker-end="url(#loader-head)" />
    <path class="edge" d="M320 149H408" marker-end="url(#loader-head)" />
    <path class="edge" d="M570 149H658" marker-end="url(#loader-head)" />
    <text class="edge-label" x="364" y="43">calls</text>
    <text class="edge-label" x="614" y="43">LBA, slow</text>
    <text class="edge-label" x="364" y="139">uses</text>
    <text class="edge-label" x="614" y="139">fast</text>
    <g class="node node--muted"><rect x="160" y="33" width="160" height="40" rx="8" /><text x="240" y="53">boot loader</text></g>
    <g class="node node--muted"><rect x="410" y="33" width="160" height="40" rx="8" /><text x="490" y="53">BIOS or UEFI</text></g>
    <g class="node node--proc"><rect x="660" y="33" width="90" height="40" rx="8" /><text x="705" y="53">disk</text></g>
    <g class="node node--call"><rect x="160" y="129" width="160" height="40" rx="8" /><text x="240" y="149">kernel</text></g>
    <g class="node node--call"><rect x="410" y="129" width="160" height="40" rx="8" /><text x="490" y="149">own drivers</text></g>
    <g class="node node--proc"><rect x="660" y="129" width="90" height="40" rx="8" /><text x="705" y="149">disk</text></g>
  </svg>
  <figcaption>The slow path is only needed until the kernel takes over</figcaption>
</figure>

- **Raw disk access:** the boot loader asks the PC firmware, the old **BIOS** or the newer **UEFI**. Disks support **Logical Block Addressing** (LBA), a simple, universal but slow way to read blocks. Slow is fine: only the boot loader uses it.
- **Files:** most boot loaders understand partition tables and can **read** common filesystems themselves. They carry small, simplified copies of features the kernel has.

> **Note:** BIOS or UEFI? Run `efibootmgr`: a list of boot entries means UEFI, an error about EFI variables means BIOS. Or check whether `/sys/firmware/efi` exists: if it does, you booted with UEFI.

## What a boot loader does

| Task | Why you care |
|---|---|
| choose between several kernels | boot an older kernel when a new one fails |
| switch between parameter sets | e.g. a normal and a recovery entry |
| let you edit kernel and parameters by hand | fix a broken boot, enter single-user mode |
| start other operating systems | dual boot |

Rescue USB sticks have made hand-editing rarer, but it is still the fastest fix when you know what's wrong.

## Which boot loaders exist

| Boot loader | What it is |
|---|---|
| **GRUB** | the near-universal standard on Linux, for BIOS and UEFI |
| systemd-boot | a simple UEFI boot manager |
| SYSLINUX | runs from many kinds of filesystems, common on rescue media |
| LILO / ELILO | one of the first Linux loaders / its UEFI version |
| EFISTUB | the kernel itself acts as a UEFI program, started straight from the firmware |
| coreboot | replaces the PC firmware and can carry a kernel |

This section focuses on GRUB. Others are picked for being simpler, faster or special-purpose. Distributions customize their loader so much that you usually can't tell which one you have just by watching it boot.

> **Key idea:** before the kernel runs, the boot loader reads the disk through the firmware (BIOS or UEFI) and its own small filesystem code, just well enough to load the kernel and its parameters.
