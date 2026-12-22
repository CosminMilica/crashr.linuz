---
title: "sysfs"
order: 2
level: devices
summary: "The /sys/devices tree: where the kernel describes each device by how it is attached."
topics: ["/sys", "sysfs", "udevadm info"]
takeaways:
  - "Names in `/dev` follow the order the kernel finds devices, so the same disk can get a different name after a reboot."
  - "sysfs, mounted on `/sys`, describes each device by its real hardware position under `/sys/devices`."
  - "The `dev` file in a sysfs device directory holds the major and minor numbers, like `8:0`."
  - "`ls -l /sys/block` shows the real path behind each block device link."
  - "`udevadm info --query=all --name=/dev/sda` is the easiest way from a `/dev` name to its sysfs path."
---

## Why /dev is not enough

Names in `/dev` are short but say little. Worse, the kernel names devices **in the order it finds them**, so the same disk can get a different name after a reboot.

**sysfs**, mounted on `/sys`, fixes that. It is a tree of files and directories where the kernel describes every device by its real hardware position. Devices live under `/sys/devices`.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 140" role="img" aria-label="The same disk inside the kernel is reachable two ways: /dev/sda, which processes use to read and write the device, and its path under /sys/devices, which is used to view and manage it.">
    <defs><marker id="sysfs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M90 50V110H258" marker-end="url(#sysfs-head)" />
    <path class="edge" d="M590 50V110H442" marker-end="url(#sysfs-head)" />
    <text class="edge-label" x="175" y="100">use it</text>
    <text class="edge-label" x="525" y="100">view &amp; manage it</text>
    <g class="node node--proc"><rect x="20" y="10" width="140" height="40" rx="8" /><text x="90" y="30">/dev/sda</text></g>
    <g class="node node--muted"><rect x="480" y="10" width="218" height="40" rx="8" /><text x="589" y="30">/sys/devices/…/sda</text></g>
    <g class="node node--call"><rect x="260" y="90" width="180" height="40" rx="8" /><text x="350" y="110">disk in kernel</text></g>
  </svg>
  <figcaption>Two paths, two jobs: the /dev file is for I/O, the sysfs directory is for information</figcaption>
</figure>

## Reading a sysfs path

The sysfs path of a SATA disk spells out how it is connected:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>/sys/devices/</code><small>sysfs root</small></span>
    <span class="part part--1"><code>pci0000:00/0000:00:17.0/</code><small>PCI bus, disk controller</small></span>
    <span class="part part--2"><code>ata3/host0/</code><small>ATA port, SCSI host</small></span>
    <span class="part part--3"><code>target0:0:0/0:0:0:0/</code><small>SCSI target, device</small></span>
    <span class="part part--4"><code>block/sda</code><small>the block device</small></span>
  </div>
  <figcaption>Long, but it depends on where the disk is plugged in, not on discovery order</figcaption>
</figure>

The device directory holds small files, meant mostly for programs:

```
$ ls /sys/devices/pci0000:00/0000:00:17.0/ata3/host0/target0:0:0/0:0:0:0/block/sda
dev  device  holders  power  queue  removable  ro  sda1  sda2  size  stat  uevent ...
$ cat /sys/devices/pci0000:00/0000:00:17.0/ata3/host0/target0:0:0/0:0:0:0/block/sda/dev
8:0
```

`dev` holds `8:0`, the major and minor numbers of `/dev/sda` (see [Device files]({{ site.baseurl }}{% link _modules/03-01-device-files.md %})).

## Shortcuts

| Command | What it shows |
|---|---|
| `ls /sys/block` | every block device. They are symbolic links |
| `ls -l /sys/block` | the real `/sys/devices` path behind each link |
| `udevadm info --query=all --name=/dev/sda` | the sysfs path of a `/dev` file, plus many attributes |

`udevadm` is the easiest way to go from a `/dev` name to its sysfs path. It is covered in [udev]({{ site.baseurl }}{% link _modules/03-05-udev.md %}).

> **Deeper:** how the kernel does this, in Part II: [sysfs]({{ site.baseurl }}{% link _modules/34-08-sysfs.md %}), [The device model]({{ site.baseurl }}{% link _modules/34-06-device-model.md %}).

> **Key idea:** `/dev` is where you use a device, `/sys/devices` is where the kernel describes it, organized by how the hardware is attached.
