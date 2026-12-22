---
title: "Logical vs physical"
order: 4
level: file-systems
summary: "Async I/O and io_uring, mmap, metadata, why disk I/O doesn't match application I/O, and what atime and a full disk cost."
topics: ["io_uring", "mmap", "metadata", "atime"]
takeaways:
  - "`O_NONBLOCK` does nothing for regular files; use io_uring for real async file I/O."
  - "`mmap` saves syscalls and copies, but costs page faults, TLB shootdowns and `SIGBUS` on I/O errors; measure first."
  - "Disk I/O can be unrelated, indirect, implicit, deflated or inflated compared with what the application asked."
  - "Latency spans 1-2 µs for a cached read to 3-10 ms for a spinning-disk miss, so operation counts alone say little."
  - "`relatime` is the default; keep 10-20% free space, since a nearly full file system fragments and slows."
---

## Not waiting: non-blocking and async I/O

Normally a thread that reads a file either gets the data from the cache at once or blocks until the disk answers. To keep working while I/O is in flight, an application has these options on Linux:

| Interface | What it does | Catch |
|---|---|---|
| `O_NONBLOCK` | makes reads and writes return `EAGAIN` instead of blocking | has **no effect on regular files**: a read that misses the cache still blocks. Only pipes, sockets and character devices honor it |
| `preadv2(..., RWF_NOWAIT)` | reads only if the data is already cached, else returns `EAGAIN` | the application still needs another way to do the slow read |
| POSIX AIO (`aio_read`, `aio_write`) | queue a request, collect the result later | glibc implements it with hidden user-space threads |
| Linux native AIO (`io_submit`, libaio) | real kernel async I/O | only truly asynchronous with `O_DIRECT`; buffered I/O may block in the submit call |
| **io_uring** (Linux 5.1+) | shared ring buffers: submit many requests and reap completions with few or no syscalls; works for buffered and direct I/O, and for sockets | the modern choice. Some hardened systems turn it off (`kernel.io_uring_disabled` since 6.6) and container seccomp profiles often block it |

> **Note:** the book mentions io_uring as new. Since then it has become the standard way to do fast asynchronous file I/O on Linux: fio, PostgreSQL 18, QEMU and many storage engines support it.

## Memory-mapped files

`mmap` maps a file into the process's address space. The program then reads and writes it like memory, with no `read` or `write` call and no copy into a separate buffer. `munmap` removes the mapping and `madvise` gives hints about it (see [FS tuning]({{ site.baseurl }}{% link _perf/08-11-fs-tuning.md %})).

| Gains | Costs |
|---|---|
| no syscall per access | first touch of each page is a **page fault**, possibly a disk read |
| no copy between kernel and user buffers | unmapping must flush stale entries from the TLB on every CPU that used them (**TLB shootdowns**) |
| simple random access to big files | I/O errors arrive as a `SIGBUS` signal, not as an error code |

Don't switch to `mmap` before you have measured. If the time goes into disk I/O, saving a few microseconds of syscall overhead per access changes nothing.

## Metadata

**Data** is a file's contents. **Metadata** is information about files and directories.

| Kind | Examples |
|---|---|
| **logical** metadata, explicit | `stat`, `chmod`, `chown`, creating and deleting files (`creat`, `unlink`, `mkdir`, `rmdir`) |
| **logical** metadata, implicit | access and modification time updates, free space and block bitmap updates |
| **physical** metadata | the on-disk structures: superblock, inodes, block pointers or extent trees, free lists, the journal |

A **metadata-heavy** workload does far more of the first kind than data I/O. A web server that `stat`s files on every request to check whether they changed is the textbook example.

## Logical I/O is not physical I/O

What an application asks for (logical I/O) and what the disks do (physical I/O) often look unrelated. The differences fall into five groups:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Application I/O enters the file system and disk I/O comes out. The difference has five causes: unrelated I/O from others, indirect I/O such as prefetch and flushing, implicit I/O from memory-mapped loads and stores, deflated I/O from caching and compression, and inflated I/O from metadata, journaling and RAID.">
    <defs><marker id="fslp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 30H278" marker-end="url(#fslp-head)" />
    <path class="edge" d="M482 30H568" marker-end="url(#fslp-head)" />
    <path class="edge" d="M380 52V96M72 96H688M72 96V116M226 96V116M380 96V116M534 96V116M688 96V116" />
    <g class="node node--proc"><rect x="1" y="8" width="188" height="44" rx="8" /><text x="95" y="30">app (logical)</text></g>
    <g class="node node--call"><rect x="280" y="8" width="200" height="44" rx="8" /><text x="380" y="30">file system</text></g>
    <g class="node node--muted"><rect x="570" y="8" width="188" height="44" rx="8" /><text x="664" y="30">disk (physical)</text></g>
    <g class="node node--muted"><rect x="2" y="116" width="140" height="64" rx="8" /><text x="72" y="138">unrelated</text><text x="72" y="160">other apps</text></g>
    <g class="node node--muted"><rect x="156" y="116" width="140" height="64" rx="8" /><text x="226" y="138">indirect</text><text x="226" y="160">read-ahead</text></g>
    <g class="node node--muted"><rect x="310" y="116" width="140" height="64" rx="8" /><text x="380" y="138">implicit</text><text x="380" y="160">mmap access</text></g>
    <g class="node node--ok"><rect x="464" y="116" width="140" height="64" rx="8" /><text x="534" y="138">deflated</text><text x="534" y="160">cache hits</text></g>
    <g class="node node--call"><rect x="618" y="116" width="140" height="64" rx="8" /><text x="688" y="138">inflated</text><text x="688" y="160">journal</text></g>
  </svg>
  <figcaption>Five reasons the disks don't do what the application asked for</figcaption>
</figure>

| Group | Disk I/O that is... | Caused by |
|---|---|---|
| **unrelated** | not from your application at all | other processes, other tenants on the same host, RAID rebuilds, scrubs, backups |
| **indirect** | from your application, but not when it asked | read-ahead; write-back flushes that arrive later in large bursts |
| **implicit** | caused by something other than a file syscall | loads and stores to `mmap`ed files: page faults read, dirty pages are written later |
| **deflated** | smaller than asked, or absent | cache hits, a block overwritten several times but flushed once, compression, merging adjacent I/O, `tmpfs` files that never reach a disk |
| **inflated** | larger than asked | metadata updates, rounding up to the record size, journal writes (data can be written twice), RAID parity and mirror writes |

### A 1-byte write

Here is how one tiny logical write can grow on a file system with 128 KB records (ZFS, for example), when the record isn't cached:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 90" role="img" aria-label="A 1-byte write to a file makes the file system read the whole 128 kilobyte record from disk, change one byte in memory, and later write back the 128 kilobyte record plus metadata.">
    <defs><marker id="fs1b-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 44H198" marker-end="url(#fs1b-head)" />
    <path class="edge" d="M362 44H398" marker-end="url(#fs1b-head)" />
    <path class="edge" d="M562 44H598" marker-end="url(#fs1b-head)" />
    <g class="node node--proc"><rect x="1" y="14" width="160" height="60" rx="8" /><text x="81" y="34">app writes</text><text x="81" y="56">1 byte</text></g>
    <g class="node node--call"><rect x="200" y="14" width="160" height="60" rx="8" /><text x="280" y="34">disk reads</text><text x="280" y="56">128 KB</text></g>
    <g class="node node--ok"><rect x="400" y="14" width="160" height="60" rx="8" /><text x="480" y="34">1 byte set</text><text x="480" y="56">in RAM</text></g>
    <g class="node node--call"><rect x="600" y="14" width="158" height="60" rx="8" /><text x="679" y="34">disk writes</text><text x="679" y="56">128 KB + meta</text></g>
  </svg>
  <figcaption>One byte asked for, more than 256 KB of disk I/O done</figcaption>
</figure>

The disk layer may also split the 128 KB into smaller device requests, and the metadata write may trigger more writes (block pointers on a copy-on-write file system, a journal entry on ext4).

## Operations are not equal

"2,000 operations per second" tells you almost nothing. The cost of one operation depends on its type, its size, whether it hits the cache, whether it is synchronous, random or sequential, and on the device. Rough orders of magnitude on a current server with NVMe storage:

| Operation | Typical latency |
|---|---|
| `open` of a cached file | 1–3 µs |
| `read` 4 KB, cached | 1–2 µs |
| `read` 128 KB, cached | 10–20 µs |
| `write` 4 KB, buffered | 2–10 µs |
| `read` 4 KB, cache miss, NVMe | 60–150 µs |
| `fsync` after a small write, NVMe | 0.1–2 ms |
| `read` 4 KB, cache miss, spinning disk | 3–10 ms |

Cached operations are pure CPU work, so a busy CPU slows them too. Under many threads, locks inside the file system can also matter more than the device.

## Special file systems

Not every file system stores data. `tmpfs` keeps files in RAM, `proc` and `sysfs` expose the kernel, `devtmpfs` holds device nodes. [Filesystems & mounts]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %}) covers them. Their "I/O" is CPU work, and it still shows up in VFS and syscall traces, so filter it out when you measure storage. List them with:

```
$ grep ^nodev /proc/filesystems
```

## Access timestamps

Each file has an access time (**atime**). Updating it on every read turns reads into metadata writes.

| Mount option | Behavior |
|---|---|
| `strictatime` | update atime on every access (the old Unix behavior) |
| `relatime` | **the default since Linux 2.6.30**: update only if atime is older than mtime or ctime, or more than 24 hours old |
| `noatime` | never update atime on reads |
| `lazytime` | (4.0+) keep timestamp updates in memory and write them later, with other inode changes or at least once a day |

With `relatime` the cost is already small. `noatime` removes the rest, if no program relies on atime.

## Capacity

A nearly full file system gets slower:

- finding free blocks takes more CPU and more metadata reads;
- the free space left is in small, scattered pieces, so new files are fragmented and I/O becomes smaller and more random;
- copy-on-write file systems (ZFS, Btrfs) suffer most, because every write needs new free space.

Watch `df -h` and `df -i` (inodes can run out before blocks do) and keep headroom, often 10–20%.

> **Key idea:** the disk is not a mirror of the application. Caching, read-ahead and write-back shrink and delay I/O; metadata, journals, record sizes and RAID enlarge it. Measure at the file system to see what the application waits for.
