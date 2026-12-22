---
title: "Rescue mode"
order: 8
level: startup
summary: "Repairing a broken system from a live image, or by booting into rescue or emergency mode."
topics: ["live image", "rescue.target", "emergency.target", "single-user"]
takeaways:
  - "When a system will not boot, a live image on a USB stick lets you mount and repair its disks from outside."
  - "`rescue.target` gives the base system and a root shell, like runlevel 1; `emergency.target` gives almost nothing, root read-only."
  - "In GRUB press `e`, add `systemd.unit=rescue.target` (or `emergency.target`) to the `linux` line, and boot with `Ctrl-X`."
  - "`init=/bin/bash` is a last resort: root is read-only, so run `mount -o remount,rw /` first and `sync` before rebooting."
  - "If the root account is locked, rescue mode may refuse the shell, so use a live image or `init=/bin/bash`."
---

## Live images first

When a system won't boot properly, the easiest fix is usually to boot something else: a **live image** on a USB stick. A live image is a complete Linux system that runs without being installed; most distributions' installer images double as one, and there are dedicated rescue images such as SystemRescue. From there you mount the broken system's disks and repair them:

| Typical repair | See |
|---|---|
| check filesystems after a crash | `fsck`, in [Filesystems]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %}) |
| reset a forgotten password | `passwd`, after `chroot` into the mounted system |
| fix a critical file such as `/etc/fstab` or `/etc/passwd` | your editor |
| restore from backups | your backup tool |

## Single-user mode

The other way is to boot the system itself into a minimal state: straight to a **root shell**, without the usual pile of services. System V called it **single-user mode** (runlevel 1). systemd has two levels of it:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 90" role="img" aria-label="From most minimal to complete: emergency.target with only a read-only root and a shell, rescue.target with local filesystems mounted and a shell, multi-user.target with network and services, and graphical.target with a desktop login.">
    <defs><marker id="rescue-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M178 30H200" marker-end="url(#rescue-head)" />
    <path class="edge" d="M348 30H370" marker-end="url(#rescue-head)" />
    <path class="edge" d="M558 30H580" marker-end="url(#rescue-head)" />
    <text class="edge-label" x="90" y="72">read-only root</text>
    <text class="edge-label" x="275" y="72">local filesystems</text>
    <text class="edge-label" x="465" y="72">network, services</text>
    <text class="edge-label" x="670" y="72">desktop login</text>
    <g class="node node--call"><rect x="2" y="10" width="176" height="40" rx="8" /><text x="90" y="30">emergency.target</text></g>
    <g class="node node--ok"><rect x="202" y="10" width="146" height="40" rx="8" /><text x="275" y="30">rescue.target</text></g>
    <g class="node node--muted"><rect x="372" y="10" width="186" height="40" rx="8" /><text x="465" y="30">multi-user.target</text></g>
    <g class="node node--muted"><rect x="582" y="10" width="176" height="40" rx="8" /><text x="670" y="30">graphical.target</text></g>
  </svg>
  <figcaption>Each step to the right starts more of the system</figcaption>
</figure>

| Target | What you get |
|---|---|
| `rescue.target` | the base system and local filesystems from `/etc/fstab`, then a root shell. Same idea as runlevel 1 |
| `emergency.target` | almost nothing: root mounted read-only and a shell. For when even `rescue` fails, such as a bad `fstab` line |

## Getting there

From the [GRUB]({{ site.baseurl }}{% link _modules/05-05-grub.md %}) menu, press `e` on the entry, add a parameter to the end of the `linux` line, and boot with `Ctrl-X`. The kernel passes it on to init (see [Kernel parameters]({{ site.baseurl }}{% link _modules/05-03-kernel-parameters.md %})):

| Add to the `linux` line | Boots into |
|---|---|
| `systemd.unit=rescue.target` (or just `rescue`) | rescue mode |
| `systemd.unit=emergency.target` (or just `emergency`) | emergency mode |
| `init=/bin/bash` | a bare shell instead of init. Last resort |

On a running system, `systemctl rescue` and `systemctl emergency` switch over directly (and drop all remote users).

Both modes usually ask for the **root password** before giving you the shell.

> **Note:** if the root account is locked, as on Ubuntu by default, rescue mode may refuse to open the shell. Use a live image, or `init=/bin/bash`. With `init=/bin/bash` the root is read-only: run `mount -o remount,rw /` before changing anything, and `sync` before you reboot.

## The catch

Single-user mode is bare: usually no network, no graphical interface, and sometimes a terminal that doesn't behave properly. That is why a live image is usually the more comfortable choice, and single-user mode the fast one when the fix is a single line in a file.

> **Key idea:** to repair a system, boot a live image, or add `systemd.unit=rescue.target` (`emergency.target` if that fails) to the kernel line for a root shell with almost nothing running.
