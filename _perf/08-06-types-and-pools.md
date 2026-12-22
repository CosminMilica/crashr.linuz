---
title: "Types & pools"
order: 6
level: file-systems
summary: "What makes ext4, XFS, ZFS and Btrfs fast or slow, where they came from, and how volumes and storage pools spread I/O over disks."
topics: ["ext4", "XFS", "ZFS", "Btrfs"]
takeaways:
  - "ext4 and XFS are journaled extent file systems that use the page cache and LVM for volumes."
  - "XFS splits the disk into allocation groups so threads can allocate in parallel; ext4 uses delayed allocation."
  - "ZFS and Btrfs are copy-on-write, pool their disks and checksum data; ZFS adds its own RAM cache, the ARC."
  - "The ARC counts as `used` in `free`, so a ZFS server looks short of memory; check `arcstat`."
  - "Copy-on-write fragments databases and VM images; turn it off per directory with `chattr +C`."
---

## Where they came from

Most of today's ideas started as fixes for the original Unix file system, which kept all inodes at one end of the disk, used tiny 512-byte blocks, and let its free list scramble so that files ended up scattered and every block cost a seek.

| Generation | What it added |
|---|---|
| **FFS** (BSD, 1984) | **cylinder groups**: the disk split into regions, each with its own inodes and data, so a file's inode and blocks sit close together; 4 KB+ blocks with 1 KB fragments for small files |
| **ext2** (1993) | FFS ideas on Linux: block groups, several timestamps |
| **ext3** (1999) | a journal, online growth, hashed directory indexes (htree) |
| **ext4, XFS, Btrfs, ZFS** | extents, delayed allocation, huge sizes, and (ZFS, Btrfs) copy-on-write and pooling |

The rest of this module is about the four you will meet today. Creating and mounting them is in [Filesystems & mounts]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %}).

## At a glance

| | ext4 | XFS | Btrfs | ZFS |
|---|---|---|---|---|
| default on | Debian, Ubuntu | RHEL and clones | Fedora Workstation, openSUSE | none (add-on module, CDDL license) |
| layout | extents, journal | extents, journal, allocation groups | copy-on-write B-trees | copy-on-write, pooled |
| volume management | external (LVM) | external (LVM) | built in | built in |
| checksums on data | no (metadata only) | no (metadata only) | yes | yes |
| snapshots | via LVM | via LVM | built in | built in |
| own RAM cache | no, page cache | no, page cache | no, page cache | yes, the **ARC** |

## ext4

The safe default. Its performance features:

| Feature | Effect |
|---|---|
| extents | files stored in long contiguous runs: bigger sequential I/O, less metadata |
| preallocation (`fallocate`) | reserve space up front so a file that grows later stays contiguous |
| delayed allocation | blocks are chosen only at flush time, when the final size is known, so related writes are placed together |
| multiblock allocator | allocates many blocks per request instead of one at a time |
| directory indexes | hashed B-trees make lookups in huge directories fast |
| faster `fsck` | unused block groups and inode tables are flagged and skipped |
| external journal | the journal can live on a separate, faster device |

Supported features are listed in `/sys/fs/ext4/features/`; those enabled on a disk are shown by `tune2fs -l /dev/DEV`. Options to change them are in `mke2fs(8)` and `ext4(5)`.

## XFS

Built for big files, big disks and many parallel writers:

| Feature | Effect |
|---|---|
| **allocation groups** | the disk is split into equal groups, each with its own inodes and free space, so threads can allocate in parallel |
| extents and delayed allocation | as in ext4 |
| external log | journal on a separate device |
| stripe alignment | at `mkfs`, `su=` and `sw=` describe the RAID stripe so allocations line up with it |
| online defragmentation | `xfs_fsr` defragments files while mounted |
| reflinks | instant file copies that share blocks until changed (`cp --reflink`) |

`xfs_info /mountpoint` shows the geometry. Detailed counters are in `/proc/fs/xfs/stat` (the book misprints it as `/prov`).

## ZFS

A file system and volume manager in one, from Sun, now developed as **OpenZFS**. Ubuntu ships the module; elsewhere you install it.

| Feature | Effect |
|---|---|
| **pooled storage** | all disks form one pool; every dataset can use every disk. Redundancy: mirrors, RAID-Z1/Z2/Z3 (single, double, triple parity) |
| copy-on-write | changed blocks are written to new places, grouped into sequential writes |
| transaction groups (TXGs) | changes are committed in batches every few seconds, so the on-disk state is always consistent |
| **ARC** | ZFS's own RAM cache, balancing recently used (MRU) and frequently used (MFU) data, guided by "ghost lists" of what it recently evicted |
| smart prefetch | tracks several sequential streams per file instead of mistaking them for random I/O |
| compression | `lz4` (the usual choice) or `zstd`; cheap in CPU, and often faster than no compression because less goes to disk |
| **SLOG** | a separate fast device for the intent log, so synchronous writes don't queue behind pool I/O |
| **L2ARC** | a flash cache behind the ARC for random reads |
| deduplication | stores identical blocks once; needs its table in RAM, or every write gets much slower |

ZFS also sends **cache flush** commands to the disks so writes survive power loss. That is correct, but on disks with slow flushes it adds latency.

> **Note:** the ARC is not the page cache. On Linux it shows up as `used` in `free`, not as `buff/cache`, which makes a ZFS server look short of memory. Check it with `arc_summary` or `arcstat`.

> **Note:** the book suggests `lzjb` as the light compression. Current OpenZFS uses `lz4` for `compression=on`, and adds `zstd`.

## Btrfs

Copy-on-write B-trees with volume management built in, in the mainline kernel.

| Feature | Effect |
|---|---|
| pooled storage | add or remove devices online; RAID 0, 1, 10, and 1C3/1C4 (three or four copies) |
| copy-on-write, extents | sequential writes, cheap snapshots and reflinks |
| subvolumes, snapshots | separate trees inside one file system; snapshots are instant |
| compression | `zlib`, `lzo` and `zstd`, per mount or per file |
| checksums | `crc32c` by default, also `xxhash`, `sha256`, `blake2b` |
| balance, scrub | move data between devices; verify all checksums in the background |
| log tree | makes `fsync` fast without committing the whole file system |

> **Note:** the book lists RAID 5/6 and deduplication as planned. RAID 5/6 exists but is still not recommended for data you care about; deduplication is done offline with tools like `duperemove`.

Copy-on-write fragments files that are rewritten in place all the time, such as databases and VM images. For those, turn it off per directory with `chattr +C` (on new, empty files or directories) or use another file system.

## Volumes and pools

You can build a file system on one disk, or spread it over many:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 250" role="img" aria-label="On the left, volumes: each file system sits on its own volume, and each volume is built from its own two disks. On the right, a pool: four disks form one pool, and three file systems share the whole pool.">
    <text class="band-label" x="0" y="12">Volumes</text>
    <text class="band-label" x="400" y="12">Pool</text>
    <path class="edge" d="M90 76V100M270 76V100" />
    <path class="edge" d="M90 140V156M45 156H135M45 156V176M135 156V176" />
    <path class="edge" d="M270 140V156M225 156H315M225 156V176M315 156V176" />
    <path class="edge" d="M470 76V100M580 76V100M690 76V100" />
    <path class="edge" d="M580 140V156M445 156H715M445 156V176M535 156V176M625 156V176M715 156V176" />
    <g class="node node--proc"><rect x="20" y="36" width="140" height="40" rx="8" /><text x="90" y="56">fs A</text></g>
    <g class="node node--proc"><rect x="200" y="36" width="140" height="40" rx="8" /><text x="270" y="56">fs B</text></g>
    <g class="node node--call"><rect x="20" y="100" width="140" height="40" rx="8" /><text x="90" y="120">volume 1</text></g>
    <g class="node node--call"><rect x="200" y="100" width="140" height="40" rx="8" /><text x="270" y="120">volume 2</text></g>
    <g class="node node--muted"><rect x="10" y="176" width="70" height="40" rx="8" /><text x="45" y="196">disk</text></g>
    <g class="node node--muted"><rect x="100" y="176" width="70" height="40" rx="8" /><text x="135" y="196">disk</text></g>
    <g class="node node--muted"><rect x="190" y="176" width="70" height="40" rx="8" /><text x="225" y="196">disk</text></g>
    <g class="node node--muted"><rect x="280" y="176" width="70" height="40" rx="8" /><text x="315" y="196">disk</text></g>
    <g class="node node--proc"><rect x="420" y="36" width="100" height="40" rx="8" /><text x="470" y="56">fs A</text></g>
    <g class="node node--proc"><rect x="530" y="36" width="100" height="40" rx="8" /><text x="580" y="56">fs B</text></g>
    <g class="node node--proc"><rect x="640" y="36" width="100" height="40" rx="8" /><text x="690" y="56">fs C</text></g>
    <g class="node node--call"><rect x="420" y="100" width="320" height="40" rx="8" /><text x="580" y="120">pool</text></g>
    <g class="node node--muted"><rect x="410" y="176" width="70" height="40" rx="8" /><text x="445" y="196">disk</text></g>
    <g class="node node--muted"><rect x="500" y="176" width="70" height="40" rx="8" /><text x="535" y="196">disk</text></g>
    <g class="node node--muted"><rect x="590" y="176" width="70" height="40" rx="8" /><text x="625" y="196">disk</text></g>
    <g class="node node--muted"><rect x="680" y="176" width="70" height="40" rx="8" /><text x="715" y="196">disk</text></g>
    <text class="edge-label" x="180" y="244">workloads isolated</text>
    <text class="edge-label" x="580" y="244">every fs uses every disk</text>
  </svg>
  <figcaption>Volumes give each file system its own disks; a pool shares all disks among all file systems</figcaption>
</figure>

| | Volumes | Pools |
|---|---|---|
| examples | LVM, `mdadm` RAID, hardware RAID | ZFS, Btrfs (LVM thin pools come close) |
| file system size | fixed by its volume, resizable with work | grows and shrinks freely within the pool |
| performance | limited to the volume's own disks | all disks serve all file systems |
| isolation | a busy volume doesn't slow the others | one noisy file system affects everyone; use separate pools to isolate |
| disks | usually identical within a volume | can mix sizes |

Either way, watch for:

| Concern | Why it matters |
|---|---|
| stripe width | should suit the I/O size of the workload |
| observability | the virtual device's utilization says little; look at each physical disk |
| CPU | software RAID parity costs CPU, though little on modern processors |
| **rebuilds** (resilvering) | replacing a disk reads the whole group for hours or days, competing with the workload. Disks grow faster than they get faster, so rebuilds keep getting longer |

> **Key idea:** ext4 and XFS are journaled extent file systems that rely on the page cache and on LVM for volumes. ZFS and Btrfs are copy-on-write, pool their disks and checksum everything, and ZFS brings its own cache, the ARC.
