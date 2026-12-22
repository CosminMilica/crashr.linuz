---
title: "Who does what"
order: 5
level: disks
summary: "Where user space stops and the kernel takes over when you work with disks."
topics: ["block I/O", "device files", "filesystem"]
takeaways:
  - "User space touches raw blocks only to set things up: `fdisk`, `parted`, `mkfs` and `mkswap` write the device file directly."
  - "After setup, the kernel does the work: files go through the filesystem and memory goes through swap."
  - "LVM follows the same pattern: tools work out the layout in user space, and the device mapper does the work in the kernel."
---

## Two ways to the disk

The line between user space and the kernel is blurry for disks. A process can reach a disk in two ways:

<figure class="flow flow--layers">
  <svg viewBox="0 0 760 340" role="img" aria-label="In user space, setup tools such as fdisk, mkfs and mkswap open the device file and use raw block access in the kernel. Everyday programs such as ls, cp and editors go through a filesystem in the kernel. Both paths then pass through the block device interface with partition mapping, then the SCSI subsystem and drivers, down to the disk or SSD.">
    <defs><marker id="who-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="10" width="760" height="60" rx="10" />
    <rect class="band" x="0" y="94" width="760" height="172" rx="10" />
    <rect class="band" x="0" y="282" width="760" height="56" rx="10" />
    <text class="band-label" x="16" y="40">User space</text>
    <text class="band-label" x="16" y="178">Kernel</text>
    <text class="band-label" x="16" y="310">Hardware</text>
    <path class="edge" d="M295 60V100" marker-end="url(#who-head)" />
    <path class="edge" d="M620 60V100" marker-end="url(#who-head)" />
    <path class="edge" d="M295 138V158" marker-end="url(#who-head)" />
    <path class="edge" d="M620 138V158" marker-end="url(#who-head)" />
    <path class="edge" d="M460 196V214" marker-end="url(#who-head)" />
    <path class="edge" d="M460 252V290" marker-end="url(#who-head)" />
    <text class="edge-label" x="355" y="87">/dev/sdb</text>
    <text class="edge-label" x="685" y="87">open file</text>
    <g class="node node--proc"><rect x="180" y="20" width="230" height="40" rx="8" /><text x="295" y="40">fdisk, mkfs, mkswap</text></g>
    <g class="node node--proc"><rect x="500" y="20" width="240" height="40" rx="8" /><text x="620" y="40">ls, cp, editors, apps</text></g>
    <g class="node node--call"><rect x="180" y="102" width="230" height="36" rx="8" /><text x="295" y="120">raw block access</text></g>
    <g class="node node--call"><rect x="500" y="102" width="240" height="36" rx="8" /><text x="620" y="120">filesystem (ext4...)</text></g>
    <g class="node node--call"><rect x="180" y="160" width="560" height="36" rx="8" /><text x="460" y="178">block device interface + partition mapping</text></g>
    <g class="node node--call"><rect x="180" y="216" width="560" height="36" rx="8" /><text x="460" y="234">SCSI subsystem and other drivers</text></g>
    <g class="node node--muted"><rect x="180" y="292" width="560" height="36" rx="8" /><text x="460" y="310">disk or SSD</text></g>
  </svg>
  <figcaption>Setup tools write the raw device; everyday programs go through a filesystem</figcaption>
</figure>

| Job | Done by | How |
|---|---|---|
| partitioning | user space (`fdisk`, `parted`) | writes the device file directly |
| creating a filesystem | user space (`mkfs`) | writes the device file directly |
| creating swap | user space (`mkswap`) | writes the device file directly |
| everyday file access | kernel | the filesystem, through system calls |
| swapping memory in and out | kernel | the virtual memory system |
| block I/O to the hardware | kernel | drivers |

So user space touches raw blocks only to **set things up**. After that, programs use only the filesystem the kernel provides, and the kernel handles swap on its own. LVM fits the same pattern: its tools work out the layout in user space, and the kernel's device mapper does the work.

> **Key idea:** user space prepares disks (partitions, filesystems, swap) by writing device files; the kernel then runs them, serving files through filesystems and memory through swap.
