---
title: "Filesystems & mounts"
order: 2
level: disks
summary: "Filesystem types, mkfs, mount and UUIDs, /etc/fstab, df and du, fsck, and the special filesystems like /proc."
topics: ["mkfs", "mount", "/etc/fstab", "fsck"]
takeaways:
  - "`mkfs -t ext4 /dev/sdf2` creates a filesystem once, and it destroys any data already on that partition."
  - "`mount` attaches a device to an existing directory, and `umount` detaches it after writing out pending data."
  - "Device names can change, so use the UUID from `blkid`, which never changes; `/etc/fstab` uses them to mount at boot."
  - "`fsck` repairs only unmounted filesystems; `fsck -n` checks without changing anything and `fsck -b` uses a backup superblock."
  - "`df -h` shows free space per filesystem, `du` shows usage per directory, and about 5% is reserved for root."
---

## What a filesystem is

A **filesystem** is a database that turns a plain block device into the tree of files and directories you use with `ls` and `cd`. Filesystems are not only for disks anymore: `/proc` and `/sys` are filesystems too, used as system interfaces.

Programs never talk to a filesystem directly. The kernel's **Virtual File System** (VFS) layer gives every filesystem the same interface, so the same system calls work everywhere. Filesystems usually live in the kernel, but with **FUSE** (Filesystem in Userspace) a user process can provide one.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 196" role="img" aria-label="Programs such as ls and cp make system calls to the VFS layer in the kernel. VFS passes each call to the right filesystem: ext4 on a disk, vfat on a USB stick, proc for kernel information, or a FUSE filesystem that runs in user space.">
    <defs><marker id="fs-vfs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 98H268" marker-end="url(#fs-vfs-head)" />
    <path class="edge" d="M390 90L518 28" marker-end="url(#fs-vfs-head)" />
    <path class="edge" d="M390 95L518 76" marker-end="url(#fs-vfs-head)" />
    <path class="edge" d="M390 101L518 122" marker-end="url(#fs-vfs-head)" />
    <path class="edge" d="M390 106L518 168" marker-end="url(#fs-vfs-head)" />
    <text class="edge-label" x="210" y="88">system calls</text>
    <g class="node node--proc"><rect x="1" y="78" width="150" height="40" rx="8" /><text x="76" y="98">ls, cp, apps</text></g>
    <g class="node node--call"><rect x="270" y="78" width="120" height="40" rx="8" /><text x="330" y="98">VFS</text></g>
    <g class="node node--ok"><rect x="520" y="6" width="238" height="40" rx="8" /><text x="639" y="26">ext4 on a disk</text></g>
    <g class="node node--ok"><rect x="520" y="54" width="238" height="40" rx="8" /><text x="639" y="74">vfat on a USB stick</text></g>
    <g class="node node--muted"><rect x="520" y="102" width="238" height="40" rx="8" /><text x="639" y="122">proc: kernel info</text></g>
    <g class="node node--muted"><rect x="520" y="150" width="238" height="40" rx="8" /><text x="639" y="170">FUSE: user space</text></g>
  </svg>
  <figcaption>VFS gives every filesystem the same interface</figcaption>
</figure>

## Filesystem types

The name in `code` is what Linux calls the type (for `mount -t`, `mkfs -t`, `/etc/fstab`).

| Type | What it is |
|---|---|
| `ext4` | the usual Linux filesystem. Successor of `ext2` and `ext3` (which added a **journal**) |
| `btrfs` | newer Linux filesystem, built to scale beyond ext4 |
| `xfs` | high-performance, the default on some distributions (RHEL 7+) |
| `vfat`, `exfat` | FAT family from Microsoft. Most USB sticks and SD cards: `vfat` up to 4 GB, `exfat` above |
| `ntfs` | the main Windows filesystem |
| `hfsplus` | Apple's older Mac filesystem |
| `iso9660` | CD-ROMs |

> **Note:** the ext family is partly backward compatible: you can mount ext2 and ext3 as ext4, but not ext4 as ext2 or ext3.

## Creating a filesystem

After partitioning, create a filesystem with `mkfs`:

```
# mkfs -t ext4 /dev/sdf2
```

`mkfs` sizes everything for the device; keep its defaults unless you know why not. It prints where it put backup copies of the **superblock**, the filesystem's top-level record. Write a few numbers down: they can save the filesystem later (see [Checking and repairing](#checking-and-repairing)).

`mkfs -t TYPE` just runs `mkfs.TYPE`, and those are often links: `mkfs.ext4` is `mke2fs`. Look up options in `mke2fs(8)`.

> **Note:** run `mkfs` only on a new or freshly repartitioned partition. On a partition with data, it destroys that data.

## Mounting

**Mounting** attaches a filesystem to the directory tree. You need three things:

| You need | Example |
|---|---|
| the device (or UUID) where the data is | `/dev/sdf2` |
| the filesystem type (usually detected for you) | `ext4` |
| the **mount point**: any existing directory | `/home/extra` |

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 210" role="img" aria-label="The device /dev/sdf2 and the mount point /home/extra go into mount. After mounting, the files of the filesystem on /dev/sdf2, photos and notes, appear under /home/extra in the directory tree.">
    <defs><marker id="fs-mount-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 44L238 88" marker-end="url(#fs-mount-head)" />
    <path class="edge" d="M171 140L238 110" marker-end="url(#fs-mount-head)" />
    <path class="edge" d="M342 100L408 120" marker-end="url(#fs-mount-head)" />
    <path class="edge" d="M490 38V58M490 90V110M490 142V154M430 154H550M430 154V166M550 154V166" />
    <text class="edge-label" x="86" y="16">device</text>
    <text class="edge-label" x="86" y="184">mount point</text>
    <g class="node node--proc"><rect x="1" y="26" width="170" height="40" rx="8" /><text x="86" y="46">/dev/sdf2</text></g>
    <g class="node node--muted"><rect x="1" y="120" width="170" height="40" rx="8" /><text x="86" y="140">/home/extra</text></g>
    <g class="node node--call"><rect x="240" y="80" width="100" height="40" rx="8" /><text x="290" y="100">mount</text></g>
    <g class="node node--muted"><rect x="460" y="6" width="60" height="32" rx="8" /><text x="490" y="22">/</text></g>
    <g class="node node--muted"><rect x="450" y="58" width="80" height="32" rx="8" /><text x="490" y="74">home</text></g>
    <g class="node node--ok"><rect x="410" y="110" width="160" height="32" rx="8" /><text x="490" y="126">extra</text></g>
    <g class="node node--ok"><rect x="380" y="166" width="100" height="32" rx="8" /><text x="430" y="182">photos</text></g>
    <g class="node node--ok"><rect x="500" y="166" width="100" height="32" rx="8" /><text x="550" y="182">notes</text></g>
  </svg>
  <figcaption>After mounting, the filesystem's files appear under the mount point</figcaption>
</figure>

| Command | What it does |
|---|---|
| `mount` | lists what is mounted |
| `mount -t ext4 /dev/sdf2 /home/extra` | mounts a device on a directory (`-t` is usually optional) |
| `umount /home/extra` | unmounts it (giving the device works too) |

`/mnt` is a scratch mount point for tests. For anything long-term, use another directory.

Each line of `mount` reads like a sentence:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>/dev/sda1</code><small>device</small></span>
    <span class="part part--plain"><code> on </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>/</code><small>mount point</small></span>
    <span class="part part--plain"><code> type </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>ext4</code><small>type</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>(rw,relatime)</code><small>options</small></span>
  </div>
  <figcaption>Special filesystems show a stand-in name instead of a device, e.g. <code>proc on /proc type proc</code></figcaption>
</figure>

## UUIDs

Device names depend on the order in which the kernel finds disks, so `/dev/sdb` can become `/dev/sdc` after a reboot. A filesystem's **UUID** never changes: `mkfs` generates it once. List them with `blkid`:

```
# blkid
/dev/sda1: UUID="3f6c1a2e-8b1d-4c57-9e2a-61b0d4f7a9c3" TYPE="ext4" PARTUUID="5e1d77a0-01"
/dev/sda5: UUID="0c9d2b77-5e4a-4f0e-b1c8-7a2d93e6f514" TYPE="swap" PARTUUID="5e1d77a0-05"
/dev/sdc1: UUID="A1B2-C3D4" TYPE="vfat"
```

```
# mount UUID=3f6c1a2e-8b1d-4c57-9e2a-61b0d4f7a9c3 /home/extra
```

You rarely type UUIDs by hand, but `/etc/fstab` uses them, and desktops mount USB sticks at paths like `/media/user/A1B2-C3D4`. FAT filesystems have a short volume serial number instead of a full UUID. `tune2fs` can change an ext UUID, for example after cloning a filesystem.

## Buffering and sync

The kernel doesn't write changes to disk right away. It keeps them in RAM and writes them when it suits it, which is much faster. It also caches blocks it has read, so files you use often come from memory.

`umount` writes out everything pending for that filesystem. `sync` forces all pending writes to all disks: run it if you must power off without unmounting.

## Mount options

| Option | Effect |
|---|---|
| `-t type` | filesystem type |
| `-r` or `-o ro` | read-only |
| `-o rw` | read-write |
| `-n` | don't update the mount database `/etc/mtab`. Needed when `/` is still read-only (boot, rescue) |
| `-o noexec` / `exec` | forbid / allow running programs from it |
| `-o nosuid` / `suid` | ignore / honor setuid programs |
| `-o uid=1000` | treat every file as owned by user 1000 (FAT and similar) |

Long options go after `-o`, separated by commas:

```
# mount -t vfat /dev/sde1 /dos -o ro,uid=1000
```

**Remount** to change options in place. The classic case is making a read-only root writable during a rescue:

```
# mount -n -o remount /
```

That relies on `/` being listed in `/etc/fstab`; otherwise give the device too.

## /etc/fstab

`/etc/fstab` lists the filesystems to mount at boot, one per line, six fields:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>UUID=3f6c…a9c3</code><small>device or UUID</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>/home</code><small>mount point</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>ext4</code><small>type</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>defaults</code><small>options</small></span>
    <span class="part part--plain"><code>  0 </code><small>dump</small></span>
    <span class="part part--plain"><code>  2  </code><small>fsck</small></span>
  </div>
  <figcaption>dump is always 0; fsck order is 1 for /, 2 for other local disks, 0 for no check</figcaption>
</figure>

```
UUID=3f6c1a2e-8b1d-4c57-9e2a-61b0d4f7a9c3 /      ext4    errors=remount-ro  0 1
UUID=0c9d2b77-5e4a-4f0e-b1c8-7a2d93e6f514 none   swap    sw                 0 0
/dev/sr0                                  /cdrom iso9660 ro,user,noauto     0 0
```

Options you mostly see only in fstab:

| Option | Meaning |
|---|---|
| `defaults` | normal settings (read-write, exec, suid, devices). A filler when you want no special options |
| `errors=remount-ro` | ext only: on a problem, remount read-only. Others: `continue` (default), `panic` (halt) |
| `noauto` | skip this line at boot and in `mount -a`. For removable media |
| `user` | ordinary users may mount it. Also turns on `nosuid`, `noexec`, `nodev` for safety |

Shortcuts once a line exists: `mount /cdrom` mounts by mount point alone; `mount -a` mounts every line without `noauto`.

Alternatives: some systems use an `/etc/fstab.d` directory (one file per filesystem), and **systemd** mount units, which are often generated from `/etc/fstab`.

## Capacity: df and du

```
$ df -h
Filesystem      Size  Used Avail Use% Mounted on
/dev/sda1       439G  201G  216G  49% /
/dev/sdd2       2.9G  4.6M  2.7G   1% /media/user/usb
```

| Command | Shows |
|---|---|
| `df` | size, used and free space of each mounted filesystem (1 KB blocks) |
| `df -h` | the same, in human units |
| `df .` or `df dir` | only the filesystem holding that directory |
| `du` | disk usage of every directory below the current one |
| `du -s *` | one total per item in the current directory (misses dot files) |

> **Note:** Used + Avail is less than Size. About 5% is **reserved** for root, so system services keep working when users fill the disk.

## Checking and repairing

Filesystem errors usually come from an unclean shutdown (power cut) or failing hardware. The checker is `fsck`; for ext filesystems it runs `e2fsck`.

```
# fsck /dev/sdb1
Pass 1: Checking inodes, blocks, and sizes
Pass 2: Checking directory structure
Pass 3: Checking directory connectivity
Pass 4: Checking reference counts
Pass 5: Checking group summary information
/dev/sdb1: 14/2048 files (0.0% non-contiguous), 312/8192 blocks
```

> **Note:** never run `fsck` on a mounted filesystem. The only exception is a root filesystem mounted read-only in single-user mode.

| Command | When |
|---|---|
| `fsck dev` | manual mode: asks before each fix |
| `fsck -p` (or `-a`) | fixes routine problems silently, stops on serious ones. Distributions run this at boot |
| `fsck -n` | check only, change nothing. Use it first when you suspect something big |
| `fsck -b num` | use the backup superblock at block `num` when the main one is damaged |
| `mkfs -n dev` | lists backup superblock locations without creating anything (forget `-n` and you wipe the disk) |
| `e2fsck -fy dev` | ext3/ext4: replay the journal after an unclean shutdown |
| `fsck -y` | answer yes to everything. Last resort only |

Files `fsck` finds without a name go to the filesystem's **lost+found** directory, named by number. If `fsck` asks lots of questions, something is seriously wrong: fix hardware or partition problems first. As a last resort, copy the raw filesystem off with `dd`, mount what you can read-only, or browse it with `debugfs`.

ext3 and ext4 rarely need manual checks: the **journal** keeps them consistent.

## Special-purpose filesystems

Some filesystems store nothing on disk; they are interfaces (see [The filesystem tree]({{ site.baseurl }}{% link _modules/02-19-filesystem-tree.md %})):

| Type | Mounted on | What it is |
|---|---|---|
| `proc` | `/proc` | one directory per process ID (`/proc/self` is you), plus kernel info like `/proc/cpuinfo` |
| `sysfs` | `/sys` | devices and kernel settings |
| `tmpfs` | `/run` and elsewhere | files kept in RAM and swap. Limit it with `size=`, or it can eat all memory |
| `squashfs` | e.g. `/snap` | compressed, read-only, unpacked on demand (snap packages) |
| `overlay` | | merges several directories into one, used by containers |

> **Deeper:** how the kernel does this, in Part II: [One interface]({{ site.baseurl }}{% link _modules/30-01-one-interface.md %}), [Mounts & types]({{ site.baseurl }}{% link _modules/30-09-mounts-and-types.md %}).

> **Key idea:** `mkfs` creates a filesystem once, `mount` attaches it to a directory, and `/etc/fstab` makes that happen at boot, by UUID. `df` shows space, `fsck` repairs, and only on unmounted filesystems.
