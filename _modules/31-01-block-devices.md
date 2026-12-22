---
title: "Block devices"
order: 1
level: block-io
summary: "Block versus character devices, sectors, logical and physical block sizes, and the two structures that describe a disk: gendisk and block_device."
topics: ["block devices", "gendisk", "sectors", "sysfs"]
takeaways:
  - "A block device is addressable (read block 7, then 90000); a character device is a stream."
  - "The sector is always 512 bytes and is the block layer's counting unit, whatever the drive's logical or physical block size."
  - "A 512e drive accepts 512-byte writes but does them slowly, so align partitions to 4 KiB."
  - "One `gendisk` per disk, one `block_device` per disk and per partition; a partition only adds an offset and size."
  - "Device limits like `max_sectors_kb`, `rotational` and `nr_requests` are files under `/sys/block/DEV/queue/`."
---

## Random access, in chunks

A **character device** is a stream: bytes come in order, and you can't go back (a keyboard, a serial port). A **block device** is addressable: you can read block 7, then block 90000, then block 7 again. Disks, SSDs, NVMe drives and USB sticks are block devices. So are virtual ones: loop devices, LVM volumes, RAID arrays, `nbd`.

That random access is why filesystems live on block devices, and why the kernel can cache and reorder their I/O. For the user side (names, partitions, mounting) see [Device names]({{ site.baseurl }}{% link _modules/03-04-device-names.md %}), [Partitions]({{ site.baseurl }}{% link _modules/04-01-partitions.md %}) and [Filesystems]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %}). This section is about what happens below the filesystem.

## Four sizes, one unit

"Block" means different things at different layers. Keep them apart:

| Name | Size | Who uses it |
|---|---|---|
| **sector** | always 512 bytes (`SECTOR_SIZE`, `SECTOR_SHIFT` is 9) | the kernel's internal unit: every offset inside the block layer is counted in these |
| **logical block size** | 512 or 4096 bytes | the smallest unit the device accepts in a command |
| **physical block size** | 512 or 4096 bytes | what the device really writes; smaller writes cost a read-modify-write |
| **page** (and folio) | 4 KiB or more | the page cache's unit |
| **filesystem block** | 1 KiB to the page size or more | chosen at `mkfs` time; a multiple of the logical block size |

The book treats the sector as the device's block. Today the sector is only a counting unit: a drive with 4 KiB logical blocks still sees `bi_sector` in 512-byte units, and the block layer converts. A "512e" drive has 512-byte logical and 4096-byte physical blocks: it accepts small writes but does them slowly. That is why partitions should start on a multiple of 4 KiB.

> **Note:** the filesystem block can't be larger than what the page cache can hold in one go, and can't be smaller than the logical block size. A filesystem made on a 4Kn drive can't be mounted with 512-byte blocks.

## Two structures

The kernel describes a disk with two structures from `include/linux/blkdev.h` and `include/linux/blk_types.h`:

```c
/* simplified: include/linux/blkdev.h, include/linux/blk_types.h */
struct gendisk {                    /* the whole disk */
    char disk_name[DISK_NAME_LEN];  /* "sda", "nvme0n1" */
    struct block_device *part0;     /* the disk as a block_device */
    struct xarray part_tbl;         /* its partitions */
    const struct block_device_operations *fops;
    struct request_queue *queue;    /* where its I/O goes */
};
struct block_device {               /* a disk or one partition */
    sector_t bd_start_sect;         /* 0 for a disk; offset for a partition */
    sector_t bd_nr_sectors;         /* size in sectors */
    struct gendisk *bd_disk;        /* back pointer */
    struct request_queue *bd_queue;
};
```

The book has a `block_device` for the whole disk and one for each partition, each with its own `gendisk`. Today it is simpler: one `gendisk` per disk, and one `block_device` per disk **and** per partition. The disk itself is `part0`; partitions hang off `part_tbl`. A partition's `block_device` only adds an offset (`bd_start_sect`) and a size, then points at the same `gendisk` and the same queue.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="One gendisk named nvme0n1 points to the block_device part0 for the whole disk and to the block_devices for partitions nvme0n1p1 and nvme0n1p2. All of them share the same request_queue.">
    <defs><marker id="bio-bd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 95H278" marker-end="url(#bio-bd-head)" />
    <path class="edge" d="M221 95C250 95 250 35 278 35" marker-end="url(#bio-bd-head)" />
    <path class="edge" d="M221 95C250 95 250 155 278 155" marker-end="url(#bio-bd-head)" />
    <path class="edge" d="M520 35H545C575 35 565 79 598 79" marker-end="url(#bio-bd-head)" />
    <path class="edge" d="M520 95H598" marker-end="url(#bio-bd-head)" />
    <path class="edge" d="M520 155H545C575 155 565 111 598 111" marker-end="url(#bio-bd-head)" />
    <g class="node node--call"><rect x="1" y="75" width="220" height="40" rx="8" /><text x="111" y="95">gendisk nvme0n1</text></g>
    <g class="node node--proc"><rect x="280" y="15" width="240" height="40" rx="8" /><text x="400" y="35">part0 (whole disk)</text></g>
    <g class="node node--proc"><rect x="280" y="75" width="240" height="40" rx="8" /><text x="400" y="95">nvme0n1p1: offset, size</text></g>
    <g class="node node--proc"><rect x="280" y="135" width="240" height="40" rx="8" /><text x="400" y="155">nvme0n1p2: offset, size</text></g>
    <g class="node node--ok"><rect x="600" y="75" width="139" height="40" rx="8" /><text x="669" y="95">request_queue</text></g>
  </svg>
  <figcaption>Partitions are views of the same disk; they share one queue</figcaption>
</figure>

A driver that wants to be a block device fills in a `gendisk` and registers it (`add_disk()`); a filesystem or a program that opens `/dev/nvme0n1p2` ends up holding the `block_device` of that partition.

## What the device tells the kernel

The device's limits are stored in a `struct queue_limits` and exported in `/sys/block/<dev>/queue/`: `logical_block_size`, `physical_block_size`, `minimum_io_size`, `optimal_io_size` (RAID stripe size), `max_sectors_kb` (largest single request), `rotational` (spinning disk or not) and `nr_requests` (queue depth the kernel allows). Everything later in this section follows from these numbers: how big a request can grow, and how many may be in flight.

## Try it

Sizes and kind of the disks you have. In a container you only see virtual disks (`vda` here is a virtio disk, so it claims to be rotational; real NVMe drives print 0):

```
$ lsblk -o NAME,SIZE,TYPE,ROTA,SCHED
NAME     SIZE TYPE ROTA SCHED
vda    460.4G disk    1 mq-deadline
`-vda1 460.4G part    1 mq-deadline
```

The three sizes of one disk (a 512e drive would show 512 and 4096):

```
$ cat /sys/block/vda/queue/{logical_block_size,physical_block_size,nr_requests}
512
512
256
```

Each disk and partition has a size in 512-byte sectors, whatever its logical block size:

```
$ cat /sys/block/vda/size
965595136
```

> **Key idea:** the block layer counts in 512-byte sectors and describes each disk with one `gendisk` plus a `block_device` per disk and per partition; the device's own block sizes and limits are in `/sys/block/<dev>/queue/`.
