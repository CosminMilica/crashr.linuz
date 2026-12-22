---
title: "Kernel parameters"
order: 3
level: boot
summary: "The text options the kernel gets at boot, the vital root= parameter, and what happens to the ones it doesn't know."
topics: ["/proc/cmdline", "root=", "ro"]
takeaways:
  - "The boot loader hands the kernel a line of text, the command line, which you can read in `/proc/cmdline`."
  - "`root=` is required, because without it the kernel cannot find init; prefer a UUID or LVM name over `/dev/sda1`."
  - "`ro` mounts root read-only first so `fsck` can check it safely, and it is remounted read-write later."
  - "The kernel keeps parameters it does not understand and passes them to init, which is how `-s` or `rescue` reach it."
  - "Change parameters in the boot loader, once from its menu or permanently in its configuration."
---

## The kernel command line

The boot loader starts the kernel with a line of text: the **kernel parameters**, also called the kernel command line. They tune things like how much the kernel logs and how drivers behave. See the line your kernel got with:

```
$ cat /proc/cmdline
BOOT_IMAGE=/boot/vmlinuz-6.8.0-45-generic root=UUID=3f1c0a2e-77b4-4d0e-9a51-5c2e8b1d44e9 ro quiet splash vt.handoff=7
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>BOOT_IMAGE=… </code><small>kernel file</small></span>
    <span class="part part--1"><code>root=UUID=3f1c…</code><small>root filesystem</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>ro</code><small>read-only first</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>quiet splash</code><small>flags</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>vt.handoff=7</code><small>key=value</small></span>
  </div>
  <figcaption>Parameters are separated by spaces: plain flags or key=value pairs</figcaption>
</figure>

| Kind | Example | Meaning |
|---|---|---|
| flag | `quiet` | print fewer messages while booting |
| flag | `splash` | show a splash screen. Cosmetic |
| flag | `ro` | mount the root filesystem read-only at first |
| key=value | `root=...` | where the root filesystem is. **Required** |
| key=value | `vt.handoff=7` | an option for one part of the kernel (`vt` = virtual terminals) |

## root=: the one that matters

Without `root`, the kernel can't find the filesystem that holds init, so user space never starts. It comes in three forms:

| Form | Example | Notes |
|---|---|---|
| device file | `root=/dev/sda1` | simple, but breaks if the disk names change |
| logical volume | `root=/dev/mapper/vg-root` | stable name from LVM |
| UUID | `root=UUID=3f1c...` | stable ID of the filesystem itself |

The last two are preferred: they don't depend on the order in which the kernel finds disks.

**Why `ro`?** The root filesystem starts read-only so `fsck` can check it safely. Once the check passes, the boot process remounts it read-write. That is normal, not a problem.

## Parameters the kernel doesn't know

The kernel doesn't reject unknown parameters. It keeps them and hands them to init when user space starts:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="The boot loader passes root, ro, quiet and -s to the kernel. The kernel uses root, ro and quiet itself, and passes the unknown -s on to init.">
    <defs><marker id="kparam-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M135 30H313" marker-end="url(#kparam-head)" />
    <path class="edge" d="M445 30H603" marker-end="url(#kparam-head)" />
    <path class="edge" d="M380 50V98" marker-end="url(#kparam-head)" />
    <text class="edge-label" x="224" y="20">root= ro quiet -s</text>
    <text class="edge-label" x="524" y="20">-s (unknown)</text>
    <text class="edge-label" x="420" y="80">known</text>
    <g class="node node--muted"><rect x="5" y="10" width="130" height="40" rx="8" /><text x="70" y="30">boot loader</text></g>
    <g class="node node--call"><rect x="315" y="10" width="130" height="40" rx="8" /><text x="380" y="30">kernel</text></g>
    <g class="node node--ok"><rect x="605" y="10" width="150" height="40" rx="8" /><text x="680" y="30">init</text></g>
    <g class="node node--muted"><rect x="265" y="100" width="230" height="40" rx="8" /><text x="380" y="120">uses root= ro quiet</text></g>
  </svg>
  <figcaption>-s tells init to start in single-user mode</figcaption>
</figure>

That is how you pass options to init from the boot menu: add `-s` and a classic System V init starts in **single-user mode**, a minimal system for repairs. On systemd the word is `rescue` (or `systemd.unit=rescue.target`), covered in [Rescue mode]({{ site.baseurl }}{% link _modules/06-08-rescue-mode.md %}).

| Where to look | What it covers |
|---|---|
| `man 7 bootparam` | the basic parameters |
| `kernel-parameters.txt` | every parameter, in the kernel's own documentation |

You change parameters in the boot loader: once by editing a menu entry, or for good in its configuration (see [GRUB]({{ site.baseurl }}{% link _modules/05-05-grub.md %})).

> **Deeper:** how the kernel does this, in Part II: [Params & exports]({{ site.baseurl }}{% link _modules/34-05-params-and-exports.md %}).

> **Key idea:** the kernel boots with a line of text from the boot loader, readable in `/proc/cmdline`. `root=` is the one it can't do without, and whatever it doesn't understand goes to init.
