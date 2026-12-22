---
title: "Kernel startup"
order: 2
level: boot
summary: "The order in which the kernel brings the machine up, and the log lines that mark user space starting."
topics: ["kernel init", "root filesystem", "PID 1"]
takeaways:
  - "The kernel starts from the inside out: CPU and memory, buses and devices, the root filesystem, and finally init."
  - "The order follows dependencies, such as a disk driver needing its bus and the SCSI layer first."
  - "Trouble starts when a driver needed for the root filesystem is a loadable module stored on that same filesystem."
  - "The fix is an initramfs, loaded by the boot loader next to the kernel."
  - "A `systemd[1]` line in the log means init is running and user space has started."
---

## Seven steps

Once the boot loader starts it, the kernel brings the machine up in roughly this order:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="Kernel startup in seven steps: 1 inspect the CPU, 2 inspect memory, 3 find device buses, 4 find devices, 5 set up subsystems such as networking, 6 mount the root filesystem, 7 start user space with init.">
    <defs><marker id="kinit-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M155 30H203" marker-end="url(#kinit-head)" />
    <path class="edge" d="M355 30H403" marker-end="url(#kinit-head)" />
    <path class="edge" d="M555 30H603" marker-end="url(#kinit-head)" />
    <path class="edge" d="M680 50V98" marker-end="url(#kinit-head)" />
    <path class="edge" d="M605 120H557" marker-end="url(#kinit-head)" />
    <path class="edge" d="M405 120H357" marker-end="url(#kinit-head)" />
    <g class="node node--muted"><rect x="5" y="10" width="150" height="40" rx="8" /><text x="80" y="30">1 CPU</text></g>
    <g class="node node--muted"><rect x="205" y="10" width="150" height="40" rx="8" /><text x="280" y="30">2 memory</text></g>
    <g class="node node--call"><rect x="405" y="10" width="150" height="40" rx="8" /><text x="480" y="30">3 buses</text></g>
    <g class="node node--call"><rect x="605" y="10" width="150" height="40" rx="8" /><text x="680" y="30">4 devices</text></g>
    <g class="node node--call"><rect x="605" y="100" width="150" height="40" rx="8" /><text x="680" y="120">5 subsystems</text></g>
    <g class="node node--call"><rect x="405" y="100" width="150" height="40" rx="8" /><text x="480" y="120">6 root fs</text></g>
    <g class="node node--ok"><rect x="205" y="100" width="150" height="40" rx="8" /><text x="280" y="120">7 init</text></g>
  </svg>
  <figcaption>Devices need their buses first; init needs the root filesystem first</figcaption>
</figure>

| Step | What happens |
|---|---|
| 1-2 | the kernel inspects the CPU and the memory. Nothing exciting |
| 3-4 | it discovers the buses (PCI, USB, ...), then the devices on them |
| 5 | it sets up extra subsystems, such as networking |
| 6 | it mounts the **root filesystem** |
| 7 | it starts **init**, the first user process |

The order is about **dependencies**: a disk driver may need its bus and the SCSI layer to be ready first. The kernel handles that for you.

> **Note:** the trouble starts when a driver the kernel needs to reach the root filesystem is a **loadable module** stored *on* that root filesystem. The fix is an initial RAM filesystem (**initramfs**, formerly initrd) that the boot loader loads next to the kernel. It is covered with user-space startup in the next section.

## Signs that user space is near

Near the end, the kernel frees the memory it used only for startup and makes its own data read-only. Then it starts init:

```
Freeing unused kernel image memory: 2588K
Write protecting the kernel read-only data: 26624k
Run /init as init process
EXT4-fs (nvme0n1p2): mounted filesystem with ordered data mode.
systemd[1]: systemd 255 running in system mode
systemd[1]: Detected architecture x86-64.
systemd[1]: Hostname set to <laptop>.
```

| Line | Means |
|---|---|
| `Freeing unused kernel ... memory` | startup code is done and thrown away |
| `Write protecting ...` | the kernel protects its own read-only data |
| `Run /init as init process` | the first user process starts (here from the initramfs) |
| `EXT4-fs ... mounted` | the real root filesystem is mounted |
| `systemd[1]: ...` | init is running: `[1]` is its process ID |

> **Key idea:** the kernel works from the inside out: CPU and memory, then buses and devices, then the root filesystem, then init. A `systemd[1]` line in the log means user space has started.
