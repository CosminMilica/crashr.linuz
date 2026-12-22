---
title: "Device names"
order: 4
level: devices
summary: "How to find a device's name, what the common /dev names mean, and why disk names can change."
topics: ["/dev/sd*", "lsscsi", "tty", "mknod"]
takeaways:
  - "A name tells you the kind (`sd`, `nvme`, `tty`) and discovery order, which can change, so never rely on `sdb` staying `sdb`."
  - "`udevadm info` is the reliable way to find a device name, and `lsscsi`, `journalctl -k` and `/proc/devices` help too."
  - "`sd` means SCSI disk, and it covers SATA, SAS and USB storage because the SCSI protocol is everywhere."
  - "`/dev/tty1` and friends are virtual consoles; `/dev/pts/*` are pseudoterminals; `/dev/tty` is your controlling terminal."
  - "`mknod` makes a device file by hand (`b 8 1` is block, major 8, minor 1), but devtmpfs and udev normally do it."
---

## Finding a device's name

| Method | Notes |
|---|---|
| `udevadm info` | the only reliable way, but needs udev (see [udev]({{ site.baseurl }}{% link _modules/03-05-udev.md %})) |
| look in `/sys` | see [sysfs]({{ site.baseurl }}{% link _modules/03-02-sysfs.md %}) |
| `journalctl -k` | kernel messages often name devices as they are found |
| `mount` | for disks that are already in use |
| `cat /proc/devices` | drivers loaded now, with their **major** numbers. Match a number to files in `/dev` |

If udev is missing, try the others, but the kernel may not have made a device file for your hardware at all.

## Disks

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>/dev/</code><small>device files</small></span>
    <span class="part part--plain"><code>  </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>sd</code><small>SCSI disk</small></span>
    <span class="part part--plain"><code>  </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>a</code><small>first disk found</small></span>
    <span class="part part--plain"><code>  </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>1</code><small>partition 1</small></span>
  </div>
  <figcaption>Written as /dev/sda1. /dev/sda is the whole disk, /dev/sda1 and /dev/sda2 are its partitions</figcaption>
</figure>

**sd** stands for SCSI disk. Real SCSI hardware is rare today, but the SCSI **protocol** is everywhere: USB storage speaks it, and the kernel also talks to SATA disks through it (details in [SCSI inside]({{ site.baseurl }}{% link _modules/03-06-scsi.md %})). `lsscsi` lists these devices:

```
$ lsscsi
[0:0:0:0]    disk    ATA      Samsung SSD 870   2B6Q  /dev/sda
[4:0:0:0]    disk    Kingston DataTraveler  1.00  /dev/sdb
```

First column: the device's address. Second: its kind. Last: its device file. The rest is vendor and model.

### Names follow discovery order

The kernel hands out `sda`, `sdb`, `sdc` in the order it finds the disks. Remove one, and the names after it shift:

<figure class="flow flow--layers" style="--w: 700px">
  <svg viewBox="0 0 700 180" role="img" aria-label="Three disks are named sda, sdb and sdc. After disk 2 is removed, disk 1 is still sda but disk 3 becomes sdb.">
    <defs><marker id="names-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="290" y="16">disk 1</text>
    <text class="edge-label" x="450" y="16">disk 2</text>
    <text class="edge-label" x="610" y="16">disk 3</text>
    <rect class="band" x="0" y="26" width="700" height="60" rx="10" />
    <rect class="band" x="0" y="112" width="700" height="60" rx="10" />
    <text class="band-label" x="16" y="56">Before</text>
    <text class="band-label" x="16" y="142">Disk 2 removed</text>
    <path class="edge" d="M290 76V120" marker-end="url(#names-head)" />
    <path class="edge" d="M610 76V120" marker-end="url(#names-head)" />
    <g class="node node--proc"><rect x="230" y="36" width="120" height="40" rx="8" /><text x="290" y="56">sda</text></g>
    <g class="node node--proc"><rect x="390" y="36" width="120" height="40" rx="8" /><text x="450" y="56">sdb</text></g>
    <g class="node node--proc"><rect x="550" y="36" width="120" height="40" rx="8" /><text x="610" y="56">sdc</text></g>
    <g class="node node--ok"><rect x="230" y="122" width="120" height="40" rx="8" /><text x="290" y="142">sda</text></g>
    <g class="node node--muted"><rect x="390" y="122" width="120" height="40" rx="8" /><text x="450" y="142">gone</text></g>
    <g class="node node--call"><rect x="550" y="122" width="120" height="40" rx="8" /><text x="610" y="142">sdb</text></g>
  </svg>
  <figcaption>Disk 3 is now sdb, so anything that pointed at /dev/sdc breaks</figcaption>
</figure>

That is why configuration should name disks by a stable ID instead (a UUID or LVM), covered in the Disks section.

## Name reference

| Name | What it is |
|---|---|
| `/dev/sd*` | disks through the SCSI layer: SATA, SAS, USB storage |
| `/dev/nvme*` | NVMe solid-state drives. List them with `nvme list` |
| `/dev/xvd*`, `/dev/vd*` | virtual disks in VMs and clouds (Xen, KVM) |
| `/dev/dm-*`, `/dev/mapper/*` | **device mapper** volumes, used by LVM |
| `/dev/sr*` | CD/DVD drives, read only. Writing goes through `/dev/sg*` |
| `/dev/hd*` | old PATA disks. A SATA disk showing up here runs in slow compatibility mode: check the firmware settings |
| `/dev/ttyS*` | serial ports: `ttyS0` is COM1 on Windows |
| `/dev/ttyUSB*`, `/dev/ttyACM*` | USB serial adapters and boards (microcontrollers) |
| `/dev/lp0`, `/dev/lp1` | one-way parallel ports (LPT1, LPT2). `/dev/parport*` are the two-way ones |
| `/dev/snd/*` | sound devices (ALSA). Old `/dev/dsp` and `/dev/audio` are OSS compatibility |

> **Note:** for serial ports you may need to join a group such as `dialout`. Connect with `screen /dev/ttyACM0`. For sound, programs usually go through a sound server like PulseAudio rather than these files.

## Terminals

A **terminal** moves characters between a process and a screen and keyboard. Most are **pseudoterminals**: software that acts like a terminal, such as your terminal window.

| Device | What it is |
|---|---|
| `/dev/tty1`, `/dev/tty2`, ... | **virtual consoles**: full-screen text or graphics sessions on the machine itself |
| `/dev/pts/0`, ... | pseudoterminals. `/dev/pts` is a filesystem of its own |
| `/dev/tty` | the **controlling terminal** of the current process, whichever that is |

| Keys / command | Switches to |
|---|---|
| `Alt-F1`, `Alt-F2`, ... | console 1, 2, ... from text mode |
| `Ctrl-Alt-F1`, ... | a console from graphics mode |
| `# chvt 1` | console 1, when the keyboard won't do it |

The graphical session takes a free console (often `tty1` or the first one without a login prompt), so try a few to get back to it.

## Making a device file

Today `devtmpfs` and udev create device files for you. You might still need `mknod` for a named pipe:

```
# mknod /dev/sda1 b 8 1     # block device, major 8, minor 1
$ mknod mypipe p            # named pipe, no numbers
```

Use `c` for a character device. Old systems kept `/dev` up to date by hand with a `MAKEDEV` script, which is why udev was invented.

> **Deeper:** how the kernel does this, in Part II: [Block devices]({{ site.baseurl }}{% link _modules/31-01-block-devices.md %}).

> **Key idea:** a device name tells you its kind (`sd`, `nvme`, `tty`) and discovery order (`a`, `b`, `0`, `1`). Order can change between boots, so never rely on `sdb` staying `sdb`.
