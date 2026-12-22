---
title: "Partition tables"
order: 1
level: disks
summary: "How a disk is split into partitions, MBR vs GPT, and how to view and change the table with parted and fdisk."
topics: ["MBR", "GPT", "fdisk", "parted"]
takeaways:
  - "A disk holds a partition table, the table defines partitions, and each partition holds a filesystem or swap."
  - "MBR allows 4 primary partitions (more via an extended one) and 2 TiB; GPT allows many partitions and far bigger disks."
  - "`parted -l`, `fdisk -l` and `lsblk` show the table; `lsblk` is the quick way to find your device name."
  - "`fdisk` writes nothing until you type `w`, while `parted` changes the disk immediately."
  - "Back up and unmount everything on the disk first, because deleting a partition makes its filesystem very hard to recover."
---

## The layers of a disk

A disk device such as `/dev/sda` is the **whole disk**. Inside it there are several layers:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="The whole disk /dev/sda starts with a partition table, followed by two partitions. Partition /dev/sda1 holds a filesystem, made of superblock and inodes plus file data. Partition /dev/sda2 holds a swap area.">
    <g class="node node--muted"><rect x="1" y="1" width="758" height="178" rx="10" /><text x="380" y="20">/dev/sda (whole disk)</text></g>
    <g class="node node--call"><rect x="14" y="40" width="112" height="126" rx="8" /><text x="70" y="93">partition</text><text x="70" y="113">table</text></g>
    <g class="node node--proc"><rect x="138" y="40" width="384" height="126" rx="8" /><text x="330" y="58">/dev/sda1</text></g>
    <g class="node node--muted"><rect x="152" y="78" width="172" height="76" rx="8" /><text x="238" y="106">superblock,</text><text x="238" y="126">inodes</text></g>
    <g class="node node--ok"><rect x="336" y="78" width="172" height="76" rx="8" /><text x="422" y="116">file data</text></g>
    <g class="node node--proc"><rect x="534" y="40" width="212" height="126" rx="8" /><text x="640" y="58">/dev/sda2</text></g>
    <g class="node node--muted"><rect x="548" y="78" width="184" height="76" rx="8" /><text x="640" y="116">swap area</text></g>
  </svg>
  <figcaption>The table says where each partition is; each partition holds a filesystem or swap</figcaption>
</figure>

| Layer | What it is | Example |
|---|---|---|
| **disk** | the whole block device | `/dev/sda` |
| **partition table** | a small area that says where each partition starts and ends (also called a **disk label**) | MBR, GPT |
| **partition** | a slice of the disk. The kernel shows it as its own block device: disk name + number | `/dev/sda1`, `/dev/sdb3` |
| **filesystem** | the database of files and directories inside a partition | ext4 |

To read a file, the kernel finds the partition in the table, then looks the file up in that partition's filesystem. Programs can also skip the filesystem and read the device directly; see [Who does what]({{ site.baseurl }}{% link _modules/04-05-who-does-what.md %}).

Most systems also have a swap partition. **LVM** adds one more, more flexible layer between disks and filesystems (see [LVM]({{ site.baseurl }}{% link _modules/04-04-lvm.md %})).

> **Note:** a partition table only draws boundaries; a filesystem is a complex data structure. That is why they use different tools: `fdisk` or `parted` for partitions, `mkfs` for filesystems.

## MBR and GPT

A partition table is just data that says how the disk's blocks are divided. Two kinds matter:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="An MBR disk: the MBR table, primary partition sda1, and extended partition sda2 that contains logical partitions sda5 and sda6. A GPT disk: the GPT table, then partitions sdb1, sdb2 and sdb3, each with a name, and room for up to 128 partitions.">
    <text class="band-label" x="0" y="50">MBR</text>
    <text class="band-label" x="0" y="152">GPT</text>
    <g class="node node--call"><rect x="64" y="8" width="80" height="84" rx="8" /><text x="104" y="50">table</text></g>
    <g class="node node--proc"><rect x="152" y="8" width="170" height="84" rx="8" /><text x="237" y="40">sda1</text><text x="237" y="62">primary</text></g>
    <g class="node node--muted"><rect x="330" y="8" width="428" height="84" rx="8" /><text x="544" y="25">sda2 extended</text></g>
    <g class="node node--proc"><rect x="344" y="40" width="196" height="42" rx="8" /><text x="442" y="61">sda5 logical</text></g>
    <g class="node node--proc"><rect x="548" y="40" width="196" height="42" rx="8" /><text x="646" y="61">sda6 logical</text></g>
    <g class="node node--call"><rect x="64" y="114" width="80" height="76" rx="8" /><text x="104" y="152">table</text></g>
    <g class="node node--proc"><rect x="152" y="114" width="140" height="76" rx="8" /><text x="222" y="142">sdb1</text><text x="222" y="164">"efi"</text></g>
    <g class="node node--proc"><rect x="300" y="114" width="140" height="76" rx="8" /><text x="370" y="142">sdb2</text><text x="370" y="164">"root"</text></g>
    <g class="node node--proc"><rect x="448" y="114" width="140" height="76" rx="8" /><text x="518" y="142">sdb3</text><text x="518" y="164">"home"</text></g>
    <g class="node node--muted"><rect x="596" y="114" width="162" height="76" rx="8" /><text x="677" y="152">up to 128</text></g>
  </svg>
  <figcaption>MBR needs an extended partition for more than four; GPT partitions are all equal and can have names</figcaption>
</figure>

| | MBR | GPT |
|---|---|---|
| Full name | Master Boot Record | GUID Partition Table |
| Age | old PC standard | used by most newer systems |
| `parted` calls it | `msdos` | `gpt` |
| Partitions | 4 **primary**; for more, one becomes **extended** and holds **logical** ones (numbered from 5) | many (usually up to 128), all the same kind |
| Partition names | no | yes |
| Disk size | up to 2 TiB | far beyond that |
| Partition type | a number: `83` Linux, `82` swap, `8e` LVM | a unique ID (GUID) per type |

You normally ignore the extended partition itself and use the logical ones inside it.

## Viewing the table

`parted -l` lists every disk and its table:

```
# parted -l
Model: ATA SAMSUNG SSD 860 (scsi)
Disk /dev/sda: 500GB
Sector size (logical/physical): 512B/512B
Partition Table: msdos

Number  Start   End    Size    Type      File system     Flags
 1      1049kB  480GB  480GB   primary   ext4            boot
 2      480GB   500GB  20.0GB  extended
 5      480GB   500GB  20.0GB  logical   linux-swap(v1)
```

| Tool | Notes |
|---|---|
| `parted -l` | MBR and GPT. Sizes are rounded to what is easy to read |
| `fdisk -l` | exact numbers, but usually in 512-byte **sectors**, so sizes can look doubled. Shows the real MBR type ID |
| `lsblk` | a quick tree of disks and partitions; use it to find your device name |
| `journalctl -k` | the kernel's own reading, e.g. `sda: sda1 sda2 < sda5 >` (`< >` = logical partitions inside the extended one) |

> **Note:** the "File system" column in `parted` is a guess from looking at the data, not the type ID stored in the table.

If you see partitions flagged `lvm` (type `8e`), devices named `/dev/dm-*` or `/dev/mapper/...`, or the words "device mapper", the system uses LVM.

## Changing the table

Before you touch a partition table:

- **Back up.** Deleting or moving a partition makes the filesystem on it very hard to recover.
- **Unmount everything on the disk.** Most distributions mount new filesystems automatically.

Both tools rewrite the table from user space, since user space can read and write a whole block device. They differ in when they write and how they tell the kernel:

| | `fdisk` | `parted` |
|---|---|---|
| When changes hit the disk | only when you type `w` | immediately, at each command |
| Can you review first? | yes, and `q` quits without writing | no |
| How the kernel learns | one system call: "reread the whole table" | one signal per changed partition |
| Kernel log message | yes (`journalctl -k`) | no |

Ways to see what the kernel now knows: `udevadm monitor --kernel` (watch partitions being removed and added), `/proc/partitions`, `/sys/block/DEVICE/`, or `/dev`. To force a reread, run `blockdev --rereadpt /dev/sdX`.

## Creating a table with fdisk

Say you want two Linux partitions on a 4 GB USB stick at `/dev/sdd` (find yours with `lsblk`). Start `fdisk` on the whole disk:

```
# fdisk /dev/sdd
Command (m for help):
```

| Key | Action |
|---|---|
| `p` | print the current table |
| `d` | delete a partition |
| `n` | new partition: type (`p` primary), number, first sector, last sector or `+size` |
| `w` | write the table and exit. No "are you sure?" |
| `q` | quit without writing anything |
| `m` | help |

The defaults are usually right. Only the size needs typing, with the `+` syntax:

```
Command (m for help): n
Partition type
   p   primary (0 primary, 0 extended, 4 free)
   e   extended (container for logical partitions)
Select (default p): p
Partition number (1-4, default 1): 1
First sector (2048-8368127, default 2048):
Last sector, +sectors or +size{K,M,G,T,P} (2048-8368127, default 8368127): +200M

Created a new partition 1 of type 'Linux' and of size 200 MiB.
```

Repeat `n` with all defaults for the rest of the disk, check with `p`, then `w`. Next step: put a filesystem on each partition (see [Filesystems & mounts]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %})).

## Geometry and SSDs

**Spinning disks** were once addressed by **CHS** (cylinder, head, sector). Modern disks report CHS values that are pure fiction; real addressing uses **LBA** (Logical Block Addressing), a simple block number. Old tools that complain about cylinder boundaries can be ignored.

**SSDs** have no moving head, but they read in fixed chunks (pages, e.g. 4096 bytes). A partition that doesn't start on a page boundary can need two reads where one would do. Current tools start partitions on 1 MB boundaries (2048 sectors of 512 bytes), which fits any common page size.

To check a partition, read its start, in 512-byte sectors:

```
$ cat /sys/block/sdf/sdf2/start
2048
```

With 4096-byte pages, a page is 8 sectors, so the start must divide evenly by 8. Here it does.

> **Key idea:** a disk holds a partition table, the table defines partitions, and each partition holds a filesystem or swap. Look with `parted -l` or `lsblk`; change with `fdisk`, which writes nothing until you press `w`.
