---
title: "One interface"
order: 1
level: vfs
summary: "Why the VFS exists: one read() for ext4, XFS, NFS, procfs and FUSE, and the layers between a system call and the disk."
topics: ["VFS", "vfs_read()", "file_operations", "everything is a file"]
takeaways:
  - "The VFS is generic code that checks a request, then calls the function the filesystem registered for that file."
  - "Anything that fills in a `file_operations` table can sit behind a descriptor: disk files, NFS, tmpfs, procfs, FUSE, pipes."
  - "The call goes through `file->f_op`, a table of function pointers; that pointer is the whole trick."
  - "Generic checks (`FMODE_READ`, `rw_verify_area()`, `fsnotify_access()`) run for every filesystem, so none rewrites them."
  - "Most filesystems implement `read_iter`, which takes an `iov_iter` describing the buffer."
---

## One call, many filesystems

[Filesystems]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %}) showed you the user's side: `mount` puts ext4, XFS, tmpfs or NFS into one tree, and `cp` works across all of them. This section shows how the kernel makes that possible.

The answer is the **Virtual File System** (VFS): a layer of generic code, plus a set of interfaces every filesystem fills in. A program calls `read()`. The VFS doesn't know or care what is behind the file descriptor. It looks up the function the filesystem registered for that file and calls it.

That works for much more than disks:

| Behind the descriptor | Who answers `read()` |
|---|---|
| `/etc/hostname` on ext4, XFS, Btrfs | the filesystem, via the page cache and the block layer |
| a file on NFS | the NFS client, which sends a network request |
| `/tmp` on tmpfs | `shmem` code: the data lives only in RAM |
| `/proc/meminfo` | procfs: the text is generated on the fly |
| a file in a FUSE mount | the kernel passes the request to a user-space daemon |
| `/dev/urandom`, a pipe, a socket | a driver or other subsystem, not a filesystem at all |

## The layers

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 250" role="img" aria-label="A read call in user space enters the kernel through the system call layer, reaches the generic VFS code, which calls the filesystem's own read method. The filesystem uses the page cache, and on a miss the block layer reads the disk. Network filesystems and procfs skip the block layer.">
    <defs><marker id="vfs-layers-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M110 40V68" marker-end="url(#vfs-layers-head)" />
    <path class="edge" d="M110 108V136" marker-end="url(#vfs-layers-head)" />
    <path class="edge" d="M110 176V204" marker-end="url(#vfs-layers-head)" />
    <path class="edge" d="M220 156H300" marker-end="url(#vfs-layers-head)" />
    <path class="edge" d="M460 156H500" marker-end="url(#vfs-layers-head)" />
    <path class="edge" d="M600 176V204" marker-end="url(#vfs-layers-head)" />
    <path class="edge" d="M220 224H500" marker-end="url(#vfs-layers-head)" />
    <text class="edge-label" x="380" y="216">cache miss</text>
    <g class="node node--proc"><rect x="10" y="10" width="200" height="30" rx="8" /><text x="110" y="25">read(fd, buf, n)</text></g>
    <g class="node node--call"><rect x="10" y="70" width="200" height="38" rx="8" /><text x="110" y="89">system call layer</text></g>
    <g class="node node--ok"><rect x="10" y="138" width="210" height="38" rx="8" /><text x="115" y="157">VFS: vfs_read()</text></g>
    <g class="node node--call"><rect x="302" y="138" width="160" height="38" rx="8" /><text x="382" y="157">f_op-&gt;read_iter</text></g>
    <g class="node node--call"><rect x="502" y="138" width="208" height="38" rx="8" /><text x="606" y="157">ext4, XFS, ...</text></g>
    <g class="node node--muted"><rect x="10" y="206" width="210" height="34" rx="8" /><text x="115" y="223">page cache</text></g>
    <g class="node node--muted"><rect x="502" y="206" width="208" height="34" rx="8" /><text x="606" y="223">block layer, disk</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user space <span class="flow-key flow-key--call"></span>kernel <span class="flow-key flow-key--ok"></span>the generic layer</figcaption>
</figure>

The VFS sits between the system calls and the filesystems. It does the work every filesystem would otherwise repeat: check the file descriptor, check permissions, resolve paths, keep caches, enforce locks, send inotify events. Then it hands over to code that knows the on-disk format.

Below the filesystem comes more shared code: the **page cache** (file data in RAM, covered with memory management later in Part II) and the **block layer** (queues of disk requests, covered in the Block I/O section). Network and pseudo filesystems skip the block layer.

## What vfs_read() really does

The system call is a thin wrapper; the real work starts in `vfs_read()` in `fs/read_write.c`. Simplified:

```c
/* simplified from vfs_read(), fs/read_write.c */
if (!(file->f_mode & FMODE_READ))     return -EBADF;
if (!(file->f_mode & FMODE_CAN_READ)) return -EINVAL;
ret = rw_verify_area(READ, file, pos, count);   /* locks, security hooks */
if (file->f_op->read)
	ret = file->f_op->read(file, buf, count, pos);
else if (file->f_op->read_iter)
	ret = new_sync_read(file, buf, count, pos);
if (ret > 0)
	fsnotify_access(file);               /* tell inotify */
```

Three things to see:

- The call goes through `file->f_op`, a table of function pointers. That one pointer is the whole trick; the next lessons unpack it.
- Most filesystems provide `read_iter`, not `read`. It takes an `iov_iter`, a description of the buffer that works for `read()`, `readv()` and in-kernel callers alike. `new_sync_read()` builds one for a plain `read()`.
- The generic checks (`FMODE_READ`, `rw_verify_area()`, `fsnotify_access()`) run for every filesystem. Nobody has to write them again.

> **Note:** the book's `sys_write()` is now `ksys_write()` behind `SYSCALL_DEFINE3(write, ...)`, and its inode and file tables hold more fields. The idea in the book has not changed.

## Everything is a file, from the inside

You know the rule from the user side: devices, pipes and sockets all have a name or a descriptor you can `read()`. From inside, the rule is just this: **anything that fills in a `file_operations` table can sit behind a descriptor.** A character driver fills `read` and `write`. procfs fills `read` with a function that formats text. A pipe fills them with code that moves bytes between two tasks. The VFS has no list of "kinds of files".

The price is that the generic model leans Unix: byte streams, directories, inodes. Filesystems that think differently must translate, as the next lessons show. The in-tree manual for all this is `Documentation/filesystems/vfs.rst`.

## Try it

Which filesystem types does your kernel know? `nodev` means "no block device needed":

```
$ head -8 /proc/filesystems
nodev	sysfs
nodev	tmpfs
nodev	bdev
nodev	proc
nodev	cgroup
nodev	cgroup2
nodev	devtmpfs
	ext4
```

Count `vfs_read()` calls per process for a few seconds (needs root and a kernel with kprobes):

```
$ sudo bpftrace -e 'kprobe:vfs_read { @[comm] = count(); } interval:s:3 { exit(); }'
Attaching 2 probes...

@[systemd-journal]: 14
@[sshd]: 61
@[bash]: 203
```

If `vfs_read` shows "not traceable", the compiler inlined it; trace `kprobe:ksys_read` instead.

See the same call on different filesystems: both reads go through `vfs_read()`, but one is answered from a disk and one is generated by procfs:

```
$ strace -e trace=read -o /dev/stdout cat /etc/hostname /proc/loadavg | head -4
read(3, "web01\n", 131072)              = 6
read(3, "", 131072)                     = 0
read(3, "0.08 0.11 0.09 1/412 20311\n", 131072) = 28
read(3, "", 131072)                     = 0
```

> **Key idea:** the VFS is generic code that checks and routes every file operation through the `f_op` table of function pointers, so one `read()` serves disks, networks, RAM and generated files alike.
