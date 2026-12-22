---
title: "The I/O stack"
order: 5
level: file-systems
summary: "The path from a read() to the disk: VFS, the page cache, dentry and inode caches, flusher threads, and features like extents, journaling and copy-on-write."
topics: ["VFS", "page cache", "dentry cache", "copy-on-write"]
takeaways:
  - "A buffered read goes syscall, VFS, page cache, file system, block layer, disk, and stops at the first cache that has the data."
  - "Tracing `vfs_read` and `vfs_write` sees every file system at once, but also sockets, pipes and `/proc`, so filter."
  - "The dentry cache remembers path lookups, including negative entries for names that do not exist."
  - "ext4 `data=ordered` journals metadata only; `data=journal` writes every data block twice."
  - "Copy-on-write never overwrites in place: a crash leaves the old or the new block, and random writes become sequential."
---

## From syscall to disk

Every file read or write travels down the same stack of kernel layers. Knowing the layers tells you where you can measure and where time can go.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 520" role="img" aria-label="The file system I/O stack. In user space, an application with its libraries makes system calls. In the kernel, calls go to the VFS, which uses the dentry and inode caches. Buffered I/O then goes through the page cache to the file system, such as ext4, XFS or Btrfs, then to the block layer and drivers, and finally to the disks. Direct I/O goes from the VFS to the file system without the page cache. Raw I/O goes from system calls straight to the block layer, without any file system.">
    <defs><marker id="fsstack-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="760" height="96" rx="10" />
    <rect class="band" x="0" y="106" width="760" height="330" rx="10" />
    <rect class="band" x="0" y="446" width="760" height="74" rx="10" />
    <text class="band-label" x="12" y="16">User space</text>
    <text class="band-label" x="12" y="122">Kernel</text>
    <text class="band-label" x="12" y="462">Hardware</text>
    <path class="edge" d="M380 72V136" marker-end="url(#fsstack-head)" />
    <path class="edge" d="M380 178V196" marker-end="url(#fsstack-head)" />
    <path class="edge" d="M380 238V256" marker-end="url(#fsstack-head)" />
    <path class="edge" d="M380 298V316" marker-end="url(#fsstack-head)" />
    <path class="edge" d="M380 358V376" marker-end="url(#fsstack-head)" />
    <path class="edge" d="M380 418V474" marker-end="url(#fsstack-head)" />
    <path class="edge" d="M250 158H40V398H248" marker-end="url(#fsstack-head)" />
    <path class="edge" d="M510 226H560V330H512" marker-end="url(#fsstack-head)" />
    <path class="edge" d="M230 206H250M230 234H250" />
    <text class="edge-label" x="110" y="334">raw I/O</text>
    <text class="edge-label" x="618" y="286">direct I/O</text>
    <g class="node node--proc"><rect x="250" y="30" width="260" height="42" rx="8" /><text x="380" y="51">application + libc</text></g>
    <g class="node node--call"><rect x="250" y="138" width="260" height="40" rx="8" /><text x="380" y="158">system calls</text></g>
    <g class="node node--call"><rect x="250" y="198" width="260" height="40" rx="8" /><text x="380" y="218">VFS</text></g>
    <g class="node node--ok"><rect x="60" y="192" width="170" height="28" rx="8" /><text x="145" y="206">dentry cache</text></g>
    <g class="node node--ok"><rect x="60" y="226" width="170" height="28" rx="8" /><text x="145" y="240">inode cache</text></g>
    <g class="node node--ok"><rect x="250" y="258" width="260" height="40" rx="8" /><text x="380" y="278">page cache</text></g>
    <g class="node node--call"><rect x="250" y="318" width="260" height="40" rx="8" /><text x="380" y="338">ext4 · XFS · Btrfs</text></g>
    <g class="node node--call"><rect x="250" y="378" width="260" height="40" rx="8" /><text x="380" y="398">block layer, drivers</text></g>
    <g class="node node--muted"><rect x="250" y="476" width="260" height="40" rx="8" /><text x="380" y="496">disks</text></g>
  </svg>
  <figcaption>Buffered I/O goes through the page cache, direct I/O skips it, raw I/O skips the file system</figcaption>
</figure>

| Path | Layers it uses |
|---|---|
| **buffered** (the default) | syscalls → VFS → page cache → file system → block layer → disk |
| **direct I/O** (`O_DIRECT`) | the same, without the page cache |
| **raw I/O** (a block device opened directly) | syscalls → block layer → disk, no file system at all |

The block layer, I/O schedulers and disks belong to the Disks section. This module covers everything above them.

## VFS

The **virtual file system** (VFS) is one interface in front of all file system types. A `read` on ext4, XFS, NFS, `tmpfs` or `/proc` enters the same `vfs_read()` function, which then calls the file system's own code.

The names are confusing: the VFS has its own in-memory **inodes** and **superblocks**, separate from the on-disk structures of the same name. On-disk ones carry the file system's prefix, such as `ext4_inode` or `ext4_super_block`.

For you, the VFS is a handy **measuring point**: trace `vfs_read`, `vfs_write`, `vfs_open` and you see every file system at once. The flip side is that you also see sockets, pipes and `/proc`, so filter by file system type.

## The caches

| Cache | Holds | Speeds up | See it |
|---|---|---|---|
| **page cache** | file contents, in pages | reads, and writes via write-back | `Cached` in `/proc/meminfo`, `free` |
| **buffer cache** | block device blocks (raw device reads, some metadata) | block device I/O | `Buffers` in `/proc/meminfo` |
| **dentry cache** (dcache) | path component → inode mappings, and **negative** entries for names that don't exist | path lookups in `open`, `stat`, `exec` | `/proc/sys/fs/dentry-state`, `dentry` in `slabtop` |
| **inode cache** | in-memory VFS inodes: owner, mode, size, timestamps | `stat`, permission checks | `/proc/sys/fs/inode-nr`, `*_inode_cache` in `slabtop` |

### Page cache

The page cache holds file pages and grows into all memory nobody else uses. When memory runs short, the kernel reclaims clean pages first; `vm.swappiness` tunes how much it prefers dropping cache over swapping out application memory (the Memory section covers this).

Since Linux 2.4 the old **buffer cache** lives inside the page cache too, so nothing is cached twice. Only the name survives, in `free` and `vmstat`.

**Dirty** pages are written back by kernel flusher threads, which show up as `kworker` threads with `flush-MAJ:MIN` in their name (one writeback context per device). They flush when:

- dirty data gets older than 30 seconds;
- an application calls `sync`, `fsync` or `msync`;
- too much memory is dirty (`vm.dirty_background_ratio`, `vm.dirty_ratio`, or their `_bytes` versions);
- reclaim (`kswapd`) needs the pages back.

### Dentry and inode caches

Opening `/var/lib/app/data.db` means looking up four names, one directory at a time. The **dentry cache** remembers each step, so a repeated lookup is a few hash table probes instead of directory reads. The fast path (**RCU-walk**) doesn't even take locks or reference counts, so lookups scale across many CPUs.

**Negative entries** remember names that don't exist. They make the endless "file not found" lookups cheap, for example a program searching ten directories for a shared library.

The **inode cache** holds the VFS inode of every cached dentry and more. Both caches grow freely and shrink under memory pressure, least recently used first.

## File system features

| Feature | What it is | Performance effect |
|---|---|---|
| **blocks** | data in fixed-size blocks, each referenced by a pointer (ext2/ext3) | big files need many pointers, and blocks can scatter |
| **extents** | data in contiguous runs: one record says "start here, this long" (ext4, XFS, Btrfs) | fewer metadata objects, larger sequential I/O |
| **journaling** | changes are written to a log first, so a crash is recovered by replaying it instead of a full `fsck` | fast recovery; extra synchronous writes, double writes if data is journaled too |
| **log-structured** | the whole file system is one append-only log (F2FS, designed for flash) | every write is sequential |
| **copy-on-write** (COW) | blocks are never overwritten in place (ZFS, Btrfs) | random writes become sequential, snapshots are cheap; files fragment as the disk fills |
| **scrubbing** | reads every block in the background and checks its checksum | finds failing disks early; competes with the real workload for I/O |

Other features with a performance cost or benefit: snapshots, compression, deduplication, checksums and TRIM (telling flash which blocks are free).

### Journal modes on ext4

| `data=` | Journals | Trade-off |
|---|---|---|
| `ordered` (default) | metadata only, but data is written before the metadata that points to it | safe and fast |
| `writeback` | metadata only, no ordering | fastest; after a crash a file can contain old garbage |
| `journal` | data and metadata | safest; every data block is written twice |

### Copy-on-write

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 90" role="img" aria-label="Copy-on-write in three steps. First the new data is written to a new block. Then the pointers are updated to point to the new block. Finally the old block is added to the free list.">
    <defs><marker id="fscow-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 44H258" marker-end="url(#fscow-head)" />
    <path class="edge" d="M482 44H518" marker-end="url(#fscow-head)" />
    <g class="node node--proc"><rect x="1" y="14" width="220" height="60" rx="8" /><text x="111" y="34">1. write data</text><text x="111" y="56">to a new block</text></g>
    <g class="node node--call"><rect x="260" y="14" width="220" height="60" rx="8" /><text x="370" y="34">2. update the</text><text x="370" y="56">pointers to it</text></g>
    <g class="node node--muted"><rect x="520" y="14" width="218" height="60" rx="8" /><text x="629" y="34">3. free the</text><text x="629" y="56">old block</text></g>
  </svg>
  <figcaption>The old data stays intact until the new copy is safely referenced</figcaption>
</figure>

A crash at any point leaves either the old or the new version, never a half-written block. Because new blocks can go anywhere, the file system can gather many random writes into one sequential stream.

> **Key idea:** a buffered read goes syscall → VFS → page cache → file system → block layer → disk, and stops early whenever a cache has the answer. Direct I/O skips the page cache, raw I/O skips the file system.
