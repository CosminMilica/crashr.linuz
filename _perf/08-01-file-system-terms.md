---
title: "File system terms"
order: 1
level: file-systems
summary: "The words this section uses: operations, logical and physical I/O, record size, inodes, VFS and volumes."
topics: ["logical I/O", "physical I/O", "VFS", "inode"]
takeaways:
  - "Applications wait on the file system, not the disk, so start storage analysis there."
  - "Logical I/O is what the application asks for; physical I/O is what the file system sends to the disks."
  - "Not every operation is I/O: `open` and `close` are operations, `read`, `write` and `stat` are I/O."
  - "\"5,000 operations per second\" may be mostly cheap `open` and `close` calls, so split operations from I/O when counting."
  - "Use syscall and file system tracing for logical I/O and `iostat` for physical I/O."
---

## Why file systems matter

Applications don't talk to disks. They call the **file system** and wait for it. A file system that answers from memory hides a slow disk completely, and one that is misconfigured can make a fast disk look slow. So when an application waits on storage, start your analysis at the file system, not at the disk.

## Terms

| Term | Meaning |
|---|---|
| **file system** | data organized as files and directories, with a file interface and permissions. Also holds special files (devices, sockets, pipes) and metadata such as timestamps |
| **file system cache** | the part of main memory that holds file system data and metadata, so it can be served without touching the disk |
| **operation** | any request to the file system: `read`, `write`, `open`, `close`, `stat`, `mkdir`, `fsync`, ... |
| **I/O** | here, only the operations that move data in or out: `read`, `write`, `stat` (reads metadata), `mkdir` (writes a directory entry). `open` and `close` are operations but not I/O |
| **logical I/O** | I/O the application asks the file system for |
| **physical I/O** | I/O the file system sends to the disks (or that an application sends straight to a device) |
| **block size**, **record size** | the size of the chunks the file system stores on disk, often 4 KB (ext4, XFS) or up to 128 KB (ZFS records) |
| **throughput** | bytes per second moved between applications and the file system |
| **operation rate** | operations per second, of all types |
| **inode** | the structure holding a file's metadata: owner, permissions, timestamps, and where its data lives (see [Inodes]({{ site.baseurl }}{% link _modules/04-06-inodes.md %})) |
| **VFS** | the virtual file system: one kernel interface in front of every file system type |
| **volume** | storage that looks like one device but can be part of a disk or several disks |
| **volume manager** | software that builds volumes out of physical devices, like LVM (see [LVM]({{ site.baseurl }}{% link _modules/04-04-lvm.md %})) |

## Operations versus I/O

Not every operation is I/O. The split matters when you count: "5,000 operations per second" can be mostly cheap `open` and `close` calls.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="File system operations split into two groups. read, write, stat and mkdir move data or metadata and count as I/O. open and close are operations but are not counted as I/O, although they can update metadata.">
    <defs><marker id="fsterms-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M300 50L170 92" marker-end="url(#fsterms-head)" />
    <path class="edge" d="M420 50L550 92" marker-end="url(#fsterms-head)" />
    <g class="node node--proc"><rect x="235" y="8" width="250" height="40" rx="8" /><text x="360" y="28">operations</text></g>
    <g class="node node--call"><rect x="10" y="94" width="330" height="44" rx="8" /><text x="175" y="116">read write stat mkdir</text></g>
    <g class="node node--muted"><rect x="420" y="94" width="290" height="44" rx="8" /><text x="565" y="116">open close</text></g>
    <text class="edge-label" x="190" y="66">I/O</text>
    <text class="edge-label" x="540" y="66">not I/O</text>
  </svg>
  <figcaption>I/O moves data or metadata; open and close only set things up</figcaption>
</figure>

Even `open` and `close` can cause disk I/O indirectly, by updating metadata or by forcing pending writes out (on NFS, `close` does).

## Logical and physical I/O

The two kinds of I/O rarely match one to one. The file system caches reads, holds writes back, adds metadata and journal writes, and rounds sizes up to its record size. The [Logical vs physical]({{ site.baseurl }}{% link _perf/08-04-logical-vs-physical.md %}) module lists every way they drift apart.

| You measure | With | It tells you |
|---|---|---|
| logical I/O | file system and syscall tracing | what the application asked for and waited on |
| physical I/O | disk tools like `iostat` | what the disks did, for whatever reason |

> **Key idea:** applications wait on logical I/O to the file system, not on physical I/O to the disks. Keep the two apart and you will read file system metrics correctly.
