---
title: "Device files"
order: 1
level: devices
summary: "How the kernel shows devices as files in /dev, the four device types, and major and minor numbers."
topics: ["/dev", "block", "character", "major/minor"]
takeaways:
  - "Most devices appear as files in `/dev`, and the kernel passes your reads and writes to the right driver."
  - "`b` is a block device (random access, has a size), `c` is a character device (a byte stream)."
  - "`p` is a named pipe with another process at the other end, and `s` is a socket."
  - "The major number picks the driver and the minor number picks the device, like which disk or partition."
  - "Not every device has a device file; network interfaces do not."
---

## Devices look like files

The kernel shows most devices to user space as **device files** (also called **device nodes**) in `/dev`. A program reads and writes a device file like any other file, and the kernel hands the work to the right **device driver** (see [The kernel]({{ site.baseurl }}{% link _modules/01-03-the-kernel.md %})).

```
$ echo blah blah > /dev/null
```

This is a normal redirection, but `/dev/null` is a device: the kernel skips the usual file handling, gives the data to the null driver, and the driver throws it away.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 140" role="img" aria-label="A process reads and writes /dev/sda1, which the kernel routes by its numbers 8, 1 to the disk driver, which talks to the disk. In the same way echo writes to /dev/null, numbers 1, 3, and the null driver discards the data.">
    <defs><marker id="devfiles-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M113 30H208" marker-end="url(#devfiles-head)" />
    <path class="edge" d="M342 30H448" marker-end="url(#devfiles-head)" />
    <path class="edge" d="M612 30H658" marker-end="url(#devfiles-head)" />
    <path class="edge" d="M113 110H208" marker-end="url(#devfiles-head)" />
    <path class="edge" d="M342 110H448" marker-end="url(#devfiles-head)" />
    <path class="edge" d="M612 110H658" marker-end="url(#devfiles-head)" />
    <text class="edge-label" x="160" y="20">read/write</text>
    <text class="edge-label" x="395" y="20">8, 1</text>
    <text class="edge-label" x="160" y="100">write</text>
    <text class="edge-label" x="395" y="100">1, 3</text>
    <g class="node node--proc"><rect x="1" y="10" width="110" height="40" rx="8" /><text x="56" y="30">process</text></g>
    <g class="node node--ok"><rect x="210" y="10" width="130" height="40" rx="8" /><text x="275" y="30">/dev/sda1</text></g>
    <g class="node node--call"><rect x="450" y="10" width="160" height="40" rx="8" /><text x="530" y="30">disk driver</text></g>
    <g class="node node--muted"><rect x="660" y="10" width="98" height="40" rx="8" /><text x="709" y="30">disk</text></g>
    <g class="node node--proc"><rect x="1" y="90" width="110" height="40" rx="8" /><text x="56" y="110">echo</text></g>
    <g class="node node--ok"><rect x="210" y="90" width="130" height="40" rx="8" /><text x="275" y="110">/dev/null</text></g>
    <g class="node node--call"><rect x="450" y="90" width="160" height="40" rx="8" /><text x="530" y="110">null driver</text></g>
    <g class="node node--muted"><rect x="660" y="90" width="98" height="40" rx="8" /><text x="709" y="110">discard</text></g>
  </svg>
  <figcaption>The numbers on a device file tell the kernel which driver gets the data</figcaption>
</figure>

Anyone can use some devices with plain tools like `cat`, no programming needed. But a file interface has limits, so not every device feature is reachable this way.

## Reading a device file

`ls -l` shows what kind of device a file is:

```
$ ls -l /dev/sda1 /dev/null
brw-rw---- 1 root disk 8, 1 Sep  6 08:37 /dev/sda1
crw-rw-rw- 1 root root 1, 3 Sep  6 08:37 /dev/null
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>b</code><small>type</small></span>
    <span class="part part--plain"><code>rw-rw---- 1 root disk </code><small>mode, owner, group</small></span>
    <span class="part part--1"><code>8</code><small>major</small></span>
    <span class="part part--plain"><code>, </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>1</code><small>minor</small></span>
    <span class="part part--plain"><code> Sep  6 08:37 </code><small>date</small></span>
    <span class="part part--3"><code>sda1</code><small>name</small></span>
  </div>
  <figcaption>Where a regular file shows its size, a device shows two numbers</figcaption>
</figure>

The first letter of the mode is the type (the rest reads like any mode, see [Permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %})):

| Type | Name | How you use it | Example |
|---|---|---|---|
| `b` | block device | fixed-size chunks, any block at any time (random access). Has a size | disks, partitions: `sda1` |
| `c` | character device | a stream of bytes in and out. No size, no going back | `/dev/null`, printers, terminals |
| `p` | named pipe | like a character device, but another **process** sits at the other end, not a driver | `fdata` |
| `s` | socket | a connection point between processes, often outside `/dev` | `/dev/log` |

## Major and minor numbers

| Number | Meaning |
|---|---|
| **major** | which driver handles the device. Similar devices share it: every SCSI disk partition (`sda3`, `sdb1`) has major `8` |
| **minor** | which device that driver should use: which disk, which partition |

> **Note:** not every device has a device file. Network interfaces, for example, have none: the kernel gives them a different interface because a single byte stream would be awkward for them.

> **Deeper:** how the kernel does this, in Part II: [Device types]({{ site.baseurl }}{% link _modules/34-01-device-types.md %}).

> **Key idea:** a device file is a door from user space to a kernel driver. Its type (`b` or `c`) says how to talk to it, and its major and minor numbers say which driver and which device.
