---
title: "Boot at a glance"
order: 1
level: boot
summary: "The boot sequence from power-on to login, and where to read the messages it leaves behind."
topics: ["boot sequence", "journalctl -k", "dmesg"]
takeaways:
  - "Boot runs in order: firmware, boot loader, kernel, init (PID 1), then the rest of the system and login."
  - "Knowing which stage you are in is what makes boot problems fixable."
  - "`journalctl -k` shows kernel messages of this boot, and `-b -1` selects the previous boot."
  - "`dmesg` shows the kernel ring buffer and works without systemd."
  - "With systemd, startup messages from user space are kept in the journal, and `journalctl -b` shows the whole boot."
---

## The boot sequence

**Booting** is everything that happens between power-on and the moment the first user process runs. In short:

<figure class="flow flow--layers" style="--w: 760px">
  <svg viewBox="0 0 760 310" role="img" aria-label="Boot in three rows. Firmware and loader: power on, then the BIOS or UEFI firmware, then the boot loader. Kernel: it initializes devices, mounts the root filesystem and starts init. User space: init runs as process 1, starts the services, and finally a login prompt.">
    <defs><marker id="glance-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="10" width="760" height="86" rx="10" />
    <rect class="band" x="0" y="112" width="760" height="86" rx="10" />
    <rect class="band" x="0" y="214" width="760" height="86" rx="10" />
    <text class="band-label" x="16" y="53">Firmware + loader</text>
    <text class="band-label" x="16" y="155">Kernel</text>
    <text class="band-label" x="16" y="257">User space</text>
    <path class="edge" d="M340 53H383" marker-end="url(#glance-head)" />
    <path class="edge" d="M545 53H588" marker-end="url(#glance-head)" />
    <path class="edge" d="M670 73V104H260V133" marker-end="url(#glance-head)" />
    <path class="edge" d="M340 155H383" marker-end="url(#glance-head)" />
    <path class="edge" d="M545 155H588" marker-end="url(#glance-head)" />
    <path class="edge" d="M670 175V206H260V235" marker-end="url(#glance-head)" />
    <path class="edge" d="M340 257H383" marker-end="url(#glance-head)" />
    <path class="edge" d="M545 257H588" marker-end="url(#glance-head)" />
    <g class="node node--muted"><rect x="180" y="33" width="160" height="40" rx="8" /><text x="260" y="53">power on</text></g>
    <g class="node node--muted"><rect x="385" y="33" width="160" height="40" rx="8" /><text x="465" y="53">BIOS or UEFI</text></g>
    <g class="node node--muted"><rect x="590" y="33" width="160" height="40" rx="8" /><text x="670" y="53">boot loader</text></g>
    <g class="node node--call"><rect x="180" y="135" width="160" height="40" rx="8" /><text x="260" y="155">init devices</text></g>
    <g class="node node--call"><rect x="385" y="135" width="160" height="40" rx="8" /><text x="465" y="155">mount root fs</text></g>
    <g class="node node--call"><rect x="590" y="135" width="160" height="40" rx="8" /><text x="670" y="155">start init</text></g>
    <g class="node node--ok"><rect x="180" y="237" width="160" height="40" rx="8" /><text x="260" y="257">init, PID 1</text></g>
    <g class="node node--proc"><rect x="385" y="237" width="160" height="40" rx="8" /><text x="465" y="257">services</text></g>
    <g class="node node--proc"><rect x="590" y="237" width="160" height="40" rx="8" /><text x="670" y="257">login</text></g>
  </svg>
  <figcaption>This section covers the first two rows; user space starts at init</figcaption>
</figure>

1. The **firmware** (BIOS or UEFI) loads and runs a **boot loader**.
2. The boot loader reads the **kernel image** from disk into RAM, hands it its **parameters** and jumps into it.
3. The **kernel** sets up devices and drivers, then mounts the **root filesystem**.
4. The kernel starts **init** as process ID 1. This is where **user space** begins.
5. init starts the rest of the system, and near the end a way to **log in**.

Knowing which stage you are in is what makes boot problems fixable. Most distributions hide these stages behind a splash screen, so you usually study them after the fact, from the logs.

## Reading boot messages

The kernel logs what it finds as it starts. The messages scroll by too fast to read, so look them up once you are logged in:

| Command | Shows |
|---|---|
| `journalctl -k` | kernel messages from the current boot |
| `journalctl -k -b -1` | kernel messages from the previous boot |
| `journalctl -b` | everything logged this boot, kernel and user space |
| `dmesg` | the **kernel ring buffer**: recent kernel messages, works without systemd |
| `/var/log/kern.log` | the kernel log file on some systems without the journal |

```
$ journalctl -k
Linux version 6.8.0-45-generic (buildd@lcy02-amd64-075) ...
Command line: BOOT_IMAGE=/boot/vmlinuz-6.8.0-45-generic root=UUID=3f1c...e9 ro quiet splash
--snip--
nvme nvme0: 8/0/0 default/read/poll queues
 nvme0n1: p1 p2
--snip--
```

The first lines name the kernel and the **command line** it got from the boot loader (see [Kernel parameters]({{ site.baseurl }}{% link _modules/05-03-kernel-parameters.md %})). Later lines show each device as its driver finds it: here an NVMe disk with two partitions.

## Messages from user space

Once init runs, startup programs print their own messages to the console, and those used to vanish when the boot finished. With systemd they don't: it captures them in the **journal**, so `journalctl -b` shows the whole boot in one place.

> **Key idea:** firmware, boot loader, kernel, init. Boot happens in that order, and `journalctl -k` (or `dmesg`) lets you replay what the kernel saw.
