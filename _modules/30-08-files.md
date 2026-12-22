---
title: "Files"
order: 8
level: vfs
summary: "struct file, the object behind a file descriptor: its position and mode, how many of them can share one dentry, and the file_operations table a driver fills in."
topics: ["struct file", "file_operations", "read_iter", "fget()"]
takeaways:
  - "A `struct file` is one opening of a file: each `open()` allocates one with its own offset `f_pos` and flags."
  - "`do_dentry_open()` copies `f_op` from `inode->i_fop`, and the last `fput()` runs `->release()` and frees it."
  - "`dup()` and `fork()` share the `struct file`, so parent and child share the offset; two separate `open()`s do not."
  - "Filesystems implement `read_iter` and `write_iter`; `ioctl` became `unlocked_ioctl` and the driver takes its own locks."
  - "Any `file_operations` method may be `NULL`; the VFS then returns an error like `ENOTTY` or uses a generic version."
---

## One open() makes one struct file

The inode is the file. The dentry is one of its names. A **`struct file`** is something else: one *opening* of it. Every successful `open()` allocates one (`alloc_empty_file()` in `fs/file_table.c`) and the descriptor you get back is a small number that leads to it.

`struct file` is in `include/linux/fs.h`. The important fields, simplified:

```c
/* simplified from struct file, include/linux/fs.h */
struct file {
	fmode_t                       f_mode;    /* FMODE_READ, FMODE_WRITE, ... */
	const struct file_operations *f_op;      /* copied from the inode */
	struct address_space         *f_mapping; /* the page cache of the inode */
	void                         *private_data; /* for the driver */
	struct inode                 *f_inode;   /* cached: f_path.dentry->d_inode */
	unsigned int                  f_flags;   /* O_APPEND, O_NONBLOCK, ... */
	struct path                   f_path;    /* mount + dentry */
	loff_t                        f_pos;     /* the file offset */
	file_ref_t                    f_ref;     /* reference count */
};
```

| Field | What it is for |
|---|---|
| `f_path` | which dentry, on which mount: the name this opening was reached by |
| `f_inode`, `f_mapping` | shortcuts to the inode and its page cache, so `read()` doesn't chase pointers |
| `f_op` | the methods; `do_dentry_open()` (`fs/open.c`) copies them from `inode->i_fop` |
| `f_mode` | what the kernel allows: read, write, seek, `FMODE_PATH` for `O_PATH` |
| `f_flags` | the `O_*` flags you passed to `open()` |
| `f_pos` | the offset that `read()`, `write()` and `lseek()` move |
| `f_ref` | how many holders: descriptors, `dup()`s, forked children, mappings, in-flight I/O |
| `private_data` | free for the driver or filesystem: a socket, a per-open state |

The book calls the count `f_count` and the path `f_dentry`; today's counter is `f_ref`, and `get_file()` and `fput()` raise and drop it. The last `fput()` closes the file: it runs `->release()`, drops the dentry and mount, and frees the structure.

> **Note:** there is no struct on disk for this. A `struct file` exists only while somebody has the file open.

## Many files, one dentry, one inode

Open the same file twice and you get two `struct file` objects, each with its own position and flags. Descriptors can also share one:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 240" role="img" aria-label="Four file descriptors lead to three struct file objects. Process A's fd 3 leads to struct file 1. Process A's fd 4 and process B's fd 5 both lead to struct file 2, because it was shared by fork. Process A's fd 6 leads to struct file 3. Struct files 1 and 2 reference the dentry for name a. Struct file 3 references the dentry for name b. Both dentries reference one inode, because the two names are hard links.">
    <defs><marker id="vfs-files-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 30H208" marker-end="url(#vfs-files-head)" />
    <path class="edge" d="M121 90L208 112" marker-end="url(#vfs-files-head)" />
    <path class="edge" d="M121 150L208 128" marker-end="url(#vfs-files-head)" />
    <path class="edge" d="M121 210H208" marker-end="url(#vfs-files-head)" />
    <path class="edge" d="M361 30L448 66" marker-end="url(#vfs-files-head)" />
    <path class="edge" d="M361 120L448 84" marker-end="url(#vfs-files-head)" />
    <path class="edge" d="M361 210H448" marker-end="url(#vfs-files-head)" />
    <path class="edge" d="M591 75L648 105" marker-end="url(#vfs-files-head)" />
    <path class="edge" d="M591 210L648 135" marker-end="url(#vfs-files-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="120" height="40" rx="8" /><text x="61" y="30">A: fd 3</text></g>
    <g class="node node--proc"><rect x="1" y="70" width="120" height="40" rx="8" /><text x="61" y="90">A: fd 4</text></g>
    <g class="node node--proc"><rect x="1" y="130" width="120" height="40" rx="8" /><text x="61" y="150">B: fd 5</text></g>
    <g class="node node--proc"><rect x="1" y="190" width="120" height="40" rx="8" /><text x="61" y="210">A: fd 6</text></g>
    <g class="node node--call"><rect x="210" y="10" width="150" height="40" rx="8" /><text x="285" y="30">struct file 1</text></g>
    <g class="node node--call"><rect x="210" y="100" width="150" height="40" rx="8" /><text x="285" y="120">struct file 2</text></g>
    <g class="node node--call"><rect x="210" y="190" width="150" height="40" rx="8" /><text x="285" y="210">struct file 3</text></g>
    <g class="node node--call"><rect x="450" y="55" width="140" height="40" rx="8" /><text x="520" y="75">dentry a</text></g>
    <g class="node node--call"><rect x="450" y="190" width="140" height="40" rx="8" /><text x="520" y="210">dentry b</text></g>
    <g class="node node--ok"><rect x="650" y="100" width="89" height="40" rx="8" /><text x="694" y="120">inode</text></g>
  </svg>
  <figcaption>fd 4 and fd 5 share one struct file (fork, dup); fd 3 and fd 6 are separate opens; a and b are hard links</figcaption>
</figure>

Whether two descriptors share one offset depends on where they lead. `dup()` and `fork()` copy the descriptor, not the `struct file`, so parent and child share `f_pos`: that's why two processes writing to an inherited stdout don't overwrite each other. Two separate `open()`s don't share it. When a file is shared like this, `fdget_pos()` takes `f_pos_lock` so that concurrent `read()`s don't tear the offset.

## file_operations

`f_op` is the table of methods that makes the VFS object-oriented in C. `struct file_operations` is in `include/linux/fs.h`:

| Method | What it does today |
|---|---|
| `read_iter`, `write_iter` | the main read and write paths; take an I/O vector (`iov_iter`), so `readv()`, `io_uring` and plain `read()` share one implementation |
| `read`, `write` | the older single-buffer forms, still used by simple drivers and `/proc` files; the VFS wraps `read_iter` in `new_sync_read()` when only that exists |
| `llseek` | `lseek()`: change `f_pos` |
| `mmap` | `mmap()` on the file (a newer `mmap_prepare` exists for filesystems being converted) |
| `open`, `release` | at open, and at the last `fput()` |
| `fsync` | `fsync()` and `fdatasync()`: push dirty data to disk |
| `unlocked_ioctl` | the device-specific `ioctl()` |
| `poll` | `poll()`, `select()` and `epoll`: is it readable now? |
| `splice_read`, `splice_write` | move data to and from pipes without copying to user space, for `sendfile()` and `splice()` |
| `iterate_shared` | `getdents()` on a directory |
| `uring_cmd` | a driver-defined command sent through `io_uring` (NVMe passthrough uses it) |
| `fallocate`, `copy_file_range`, `remap_file_range` | preallocation, in-kernel copy, reflink |

Any method may be `NULL`: the VFS then returns an error such as `ENOTTY`, or falls back to a generic version.

Two changes since the book. First, the book's `ioctl` method took the **big kernel lock** around every call. The BKL is gone from the tree, and the method is now `unlocked_ioctl`: the driver takes whatever lock it needs. (`compat_ioctl` handles 32-bit programs on a 64-bit kernel.) Second, `aio_read` and `aio_write` have been replaced by `read_iter` and `write_iter`.

The kernel looks the file up from the descriptor in `fget()`, `fs/file.c`, and the `read()` system call ends in `vfs_read()` (`fs/read_write.c`), which calls `f_op->read_iter` or `->read`.

## Try it

Every descriptor of a process is a link in `/proc/PID/fd`, and `fdinfo` shows the `struct file` itself: offset, flags, mount id, inode:

```
$ ls -l /proc/self/fd
lrwx------ 1 ana ana 64 Dec 22 10:14 0 -> /dev/pts/0
lrwx------ 1 ana ana 64 Dec 22 10:14 1 -> /dev/pts/0
lrwx------ 1 ana ana 64 Dec 22 10:14 2 -> /dev/pts/0
lr-x------ 1 ana ana 64 Dec 22 10:14 3 -> /proc/4121/fd
$ cat /proc/self/fdinfo/0
pos:	0
flags:	0100002
mnt_id:	27
ino:	3
```

`flags` is octal: `02` is `O_RDWR`, and `0100000` is `O_LARGEFILE`, which the kernel sets on 64-bit systems. Now prove that `fork()` shares the offset:

```
$ bash -c 'exec 3< /etc/hostname; (read -n 3 -u 3 x); cat /proc/$$/fdinfo/3 | head -1'
pos:	3
```

The subshell read three bytes through its inherited descriptor, and the parent's offset moved.

> **Key idea:** a `struct file` is one opening of a file: it holds the offset, the mode and a pointer to the dentry, and it carries the `file_operations` that do the real work. Descriptors are shortcuts to it, and `fork()` or `dup()` share it.
