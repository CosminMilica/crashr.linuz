---
title: "Buffer heads"
order: 2
level: block-io
summary: "What a buffer head was for, why it became a legacy interface, and how iomap and folios replace it in modern filesystems."
topics: ["buffer_head", "iomap", "folios", "page cache"]
takeaways:
  - "A buffer head maps one block of a page to a disk address and tracks its state: legacy, and no longer the unit of I/O."
  - "It costs one structure per block, does block-by-block I/O, and fits poorly with large folios."
  - "iomap asks the filesystem only \"where is this file range on disk?\" and builds the bios itself."
  - "`struct iomap` types: `IOMAP_HOLE`, `IOMAP_DELALLOC`, `IOMAP_MAPPED`, `IOMAP_UNWRITTEN`."
  - "Buffer heads still serve metadata blocks and older filesystems, so you will meet them in source."
---

## The old bridge

A page in the page cache is 4 KiB or more, but a filesystem block can be 1 KiB, and a disk works in sectors. Something has to remember "this part of the page is block 5812 of that device, and it is dirty". In early Linux that something was the **buffer head**, `struct buffer_head` in `include/linux/buffer_head.h`.

```c
/* simplified: include/linux/buffer_head.h */
struct buffer_head {
    unsigned long b_state;          /* BH_Uptodate, BH_Dirty, BH_Mapped... */
    struct buffer_head *b_this_page;/* next buffer in the same page */
    struct folio *b_folio;          /* the cache memory it describes */
    sector_t b_blocknr;             /* block number on the device */
    size_t b_size;                  /* size of the block */
    struct block_device *b_bdev;    /* which device */
};
```

One buffer head per block, chained in a ring through the page. It did two jobs:

| Job | How |
|---|---|
| **map** a piece of a page to a place on disk | `b_bdev` + `b_blocknr` + `b_size` |
| **track state** of that piece | `b_state` bits: valid data (`BH_Uptodate`), needs writing (`BH_Dirty`), has a disk address (`BH_Mapped`) |

The book also gives it a third job, as the unit of block I/O: each buffer head was submitted on its own, as one tiny request. That job is gone. Today a filesystem builds a `bio` for a whole run of pages, and the buffer head is only metadata. (The book's `submit_bh()` survives as `bh_submit()` in `fs/buffer.c`, and even it just wraps the buffer head in a one-segment `bio`.)

## Why they faded

Buffer heads cost memory and time, and they were designed around pages, not around files:

- One structure per block: a 4 KiB page with 1 KiB blocks carried four of them, and a 1 GiB file cached with 4 KiB blocks carried 262,144.
- Their I/O is block by block. A big sequential write became many small bios that the block layer had to merge back.
- They describe the *cache*, not the *file*. To read file offset X, a filesystem asks "where is it on disk?", maps it, and then has to do the rest by hand.

The page cache itself moved on, too. It now stores **folios**: groups of contiguous pages, from one page up to many megabytes, handled as one object (the Memory section, 29, covers them). That is why `b_folio`, not a page, is the field that points at the cache. A 2 MiB folio with a single buffer head per 4 KiB is wasteful, and the whole buffer-head model gets worse the bigger the folios become.

## The modern path: iomap

The replacement is **iomap** (`fs/iomap/`, header `include/linux/iomap.h`). The idea: the filesystem only answers one question, "for this range of this file, where is it on disk?", and the library does everything else.

<figure class="flow" style="--w: 812px">
  <svg viewBox="0 0 812 150" role="img" aria-label="The iomap library iterates over a file range and asks the filesystem for a mapping. The filesystem answers with a struct iomap: a disk address, a length and a type. The library then reads, writes or does direct I/O on the folios and builds the bios itself.">
    <defs><marker id="bio-iomap-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M276 40H384" marker-end="url(#bio-iomap-head)" />
    <path class="edge" d="M384 70H278" marker-end="url(#bio-iomap-head)" />
    <path class="edge" d="M631 55H679" marker-end="url(#bio-iomap-head)" />
    <text class="edge-label" x="331" y="28">file range?</text>
    <text class="edge-label" x="331" y="92">struct iomap</text>
    <g class="node node--proc"><rect x="1" y="30" width="275" height="50" rx="8" /><text x="138" y="55">filesystem (ext4, xfs, btrfs)</text></g>
    <g class="node node--call"><rect x="386" y="30" width="245" height="50" rx="8" /><text x="508" y="55">iomap library (fs/iomap/)</text></g>
    <g class="node node--ok"><rect x="681" y="30" width="130" height="50" rx="8" /><text x="746" y="55">folios + bios</text></g>
  </svg>
  <figcaption>The filesystem maps ranges; the library moves the data</figcaption>
</figure>

The answer is a `struct iomap`: the disk address (`addr`), the file offset and length it covers, the `bdev`, and a `type`:

| `type` | Meaning |
|---|---|
| `IOMAP_HOLE` | no blocks yet, nothing to read |
| `IOMAP_DELALLOC` | space reserved, blocks not chosen yet (delayed allocation) |
| `IOMAP_MAPPED` | blocks exist at `addr` |
| `IOMAP_UNWRITTEN` | blocks allocated but never written: reads see zeros |

With that, the library implements buffered reads and writes (`iomap_readahead()`, `iomap_file_buffered_write()`), writeback (`iomap_writepages()`) and direct I/O (`iomap_dio_rw()`). It works with any folio size and builds large bios. XFS uses it throughout; btrfs uses it for direct I/O; ext4 uses it for direct I/O and has an iomap-based buffered path (`ext4_iomap_read_folio()`, `ext4_iomap_writepages()` in `fs/ext4/inode.c`) for files where it is enabled. The design document is `Documentation/filesystems/iomap/design.rst`.

> **Note:** buffer heads are not removed. Metadata blocks (superblocks, bitmaps, inode tables) are still read through them in many filesystems, and the ones that predate iomap still use them for data. The block device's own page cache uses them too. So you will still meet `__bread_gfp()` and `bdev_getblk()` in the source; just don't expect them in new code.

## Try it

The kernel keeps a cache of buffers for raw block device access. Its size shows in `/proc/meminfo` as `Buffers`, separate from file data in `Cached`:

```
$ grep -E '^(Buffers|Cached|Dirty|Writeback):' /proc/meminfo
Buffers:          412344 kB
Cached:          6821004 kB
Dirty:              1288 kB
Writeback:             0 kB
```

Reading the raw device fills `Buffers`, reading a file fills `Cached`. Look at where your kernel source has them (if you have a source tree; in your [lab VM]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})):

```
$ ls fs/iomap/
bio.c  buffered-io.c  direct-io.c  fiemap.c  ioend.c  iter.c  seek.c  swapfile.c  ...
```

> **Key idea:** a buffer head maps one block of a page to a disk address and tracks its state; it is legacy now. Modern filesystems let iomap ask them "where is this file range on disk?" and build whole-folio bios themselves.
