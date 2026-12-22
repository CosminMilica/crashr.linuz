---
title: "The initramfs"
order: 7
level: startup
summary: "Why a tiny RAM filesystem runs before the real init, what it does, and how to inspect and rebuild it."
topics: ["initramfs", "switch_root", "dracut", "update-initramfs"]
takeaways:
  - "The kernel needs a storage driver to mount root, but drivers are modules stored on that unmounted root filesystem."
  - "The initramfs is a small archive of drivers and tools that the boot loader loads next to the kernel, via GRUB's `initrd` line."
  - "The kernel runs `/init` inside it, which loads the drivers for the real root device and mounts it."
  - "`switch_root` then frees the RAM filesystem, makes the real root `/`, and runs the real init."
  - "Rebuild it with `update-initramfs -u`, `dracut -f` or `mkinitcpio -P` after changing storage or encryption settings."
---

## Why it exists

To mount the root filesystem, the kernel needs the driver for the hardware it sits on: an NVMe or SATA controller, RAID, LVM, encryption. The kernel can't ask the BIOS or UEFI to read the disk for it. Distribution kernels can't build in every storage driver, so most come as **loadable modules**, which are files. And files live on a filesystem the kernel hasn't mounted yet.

The way out is the **initial RAM filesystem** (initramfs): a small archive of driver modules and tools that the boot loader loads into memory next to the kernel. It is a short user-space stop before the real one.

## What it does

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="The boot loader loads the kernel and the initramfs archive. The kernel unpacks the archive into a RAM filesystem mounted at root and runs its init. That init loads the storage drivers, mounts the real root filesystem, and then switch_root hands over to the real init on disk.">
    <defs><marker id="initrfs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M230 40H268" marker-end="url(#initrfs-head)" />
    <path class="edge" d="M490 40H528" marker-end="url(#initrfs-head)" />
    <path class="edge" d="M640 60V118" marker-end="url(#initrfs-head)" />
    <path class="edge" d="M530 140H492" marker-end="url(#initrfs-head)" />
    <path class="edge" d="M270 140H232" marker-end="url(#initrfs-head)" />
    <text class="edge-label" x="250" y="114">switch_root</text>
    <g class="node node--muted"><rect x="10" y="20" width="220" height="40" rx="8" /><text x="120" y="40">boot loader</text></g>
    <g class="node node--call"><rect x="270" y="20" width="220" height="40" rx="8" /><text x="380" y="40">kernel unpacks</text></g>
    <g class="node node--proc"><rect x="530" y="20" width="220" height="40" rx="8" /><text x="640" y="40">/init in RAM</text></g>
    <g class="node node--proc"><rect x="530" y="120" width="220" height="40" rx="8" /><text x="640" y="140">load drivers</text></g>
    <g class="node node--proc"><rect x="270" y="120" width="220" height="40" rx="8" /><text x="380" y="140">mount real root</text></g>
    <g class="node node--ok"><rect x="10" y="120" width="220" height="40" rx="8" /><text x="120" y="140">real init</text></g>
  </svg>
  <figcaption>The initramfs borrows / just long enough to find the real one</figcaption>
</figure>

1. The boot loader loads the kernel and the initramfs archive into memory (the `initrd` line in [GRUB]({{ site.baseurl }}{% link _modules/05-05-grub.md %})).
2. The kernel unpacks the archive into a temporary filesystem in RAM, mounts it at `/` and runs the `/init` program inside it.
3. That init starts a `udevd` that loads the drivers for the real root device. On systemd distributions it is a small systemd with almost no units.
4. It mounts the real root filesystem.
5. At the very end, `switch_root` deletes the RAM filesystem's contents to free the memory, makes the real root `/`, and runs the real init.

This is the `Run /init as init process` line you saw in [Kernel startup]({{ site.baseurl }}{% link _modules/05-02-kernel-startup.md %}).

## Look inside

| Command | Distributions |
|---|---|
| `lsinitramfs /boot/initrd.img-$(uname -r)` | Debian, Ubuntu (initramfs-tools): list the files |
| `unmkinitramfs /boot/initrd.img-$(uname -r) dir` | Debian, Ubuntu: unpack into `dir` |
| `lsinitrd` | Fedora, RHEL and others that use dracut |
| `lsinitcpio` | Arch (mkinitcpio) |

Underneath it is a compressed `cpio` archive, sometimes several glued together (see `man 1 cpio`).

## Rebuild it

You almost never build one by hand. Your distribution's tool regenerates it when you install a kernel; run it yourself after changing something the early boot needs, such as storage drivers or encryption settings:

| Tool | Command |
|---|---|
| initramfs-tools (Debian, Ubuntu) | `update-initramfs -u` |
| dracut (Fedora, RHEL, openSUSE, newer Ubuntu) | `dracut -f` |
| mkinitcpio (Arch) | `mkinitcpio -P` |

## initrd or initramfs?

The older **initial RAM disk** (initrd) was a disk image; today's initramfs is a `cpio` archive, which is easier to build. The old name stuck: files are often still called `initrd.img`, and the GRUB command is `initrd`.

> **Note:** if the kernel has every driver needed for the root filesystem built in, you can boot without an initramfs and save a moment of boot time. Try it once by deleting the `initrd` line in the GRUB menu editor, not in the config file. Generic distribution kernels usually need it, for example to find the root by UUID.

> **Key idea:** the initramfs is a tiny temporary root in RAM that loads the drivers for the real root, mounts it, and hands over to the real init with `switch_root`.
