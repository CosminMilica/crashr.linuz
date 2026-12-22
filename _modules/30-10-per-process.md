---
title: "Per-process data"
order: 10
level: vfs
summary: "How a task finds its files, its root and its mounts: files_struct and the fd table, fs_struct, the mount namespace, and which of them threads share."
topics: ["files_struct", "fdtable", "fs_struct", "nsproxy"]
takeaways:
  - "A task reaches the VFS through three pointers: `files` (descriptors), `fs` (root, cwd, umask) and `nsproxy` (mount namespace)."
  - "A file descriptor is just an index into `fd[]`; the lowest free slot is found with bitmaps."
  - "`chroot()` changes only where this process's walk starts for `/`; it unmounts nothing."
  - "`CLONE_FILES`, `CLONE_FS` and `CLONE_NEWNS` decide whether each is shared or copied: thread versus process."
  - "A forked child copies the fd table but shares the `struct file`s, so offsets are shared; later `open()` and `close()` are not."
---

## Three pointers in task_struct

The VFS objects so far are global: a superblock, an inode or a dentry exists once, whoever uses it. But some state belongs to *one process*: which files it has open, what `/` means to it, and which mounts it can see. The `task_struct` ([The task_struct]({{ site.baseurl }}{% link _modules/20-02-task-struct.md %})) holds one pointer for each:

| Pointer | Structure | Holds |
|---|---|---|
| `files` | `struct files_struct` | the open file descriptors |
| `fs` | `struct fs_struct` | root directory, current directory, `umask` |
| `nsproxy` | `struct nsproxy` | the namespaces; `mnt_ns` is the mount namespace |

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 300" role="img" aria-label="A task_struct has three pointers. The files pointer leads to files_struct, then to the fd table, an array indexed by descriptor number, whose entries lead to struct file, then to a dentry, then to an inode. The fs pointer leads to fs_struct, which holds root and pwd as path structures that lead to dentries. The nsproxy pointer leads to nsproxy and then to the mount namespace, the tree of mounts.">
    <defs><marker id="vfs-proc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 130L168 50" marker-end="url(#vfs-proc-head)" />
    <path class="edge" d="M141 140L168 150" marker-end="url(#vfs-proc-head)" />
    <path class="edge" d="M141 150L168 250" marker-end="url(#vfs-proc-head)" />
    <path class="edge" d="M301 50H328" marker-end="url(#vfs-proc-head)" />
    <path class="edge" d="M451 50H478" marker-end="url(#vfs-proc-head)" />
    <path class="edge" d="M591 50H618" marker-end="url(#vfs-proc-head)" />
    <path class="edge" d="M301 150H478" marker-end="url(#vfs-proc-head)" />
    <path class="edge" d="M301 250H328" marker-end="url(#vfs-proc-head)" />
    <path class="edge" d="M451 250H478" marker-end="url(#vfs-proc-head)" />
    <text class="edge-label" x="120" y="92">files</text>
    <text class="edge-label" x="100" y="196">nsproxy</text>
    <text class="edge-label" x="400" y="140">root, pwd</text>
    <g class="node node--proc"><rect x="1" y="120" width="140" height="40" rx="8" /><text x="71" y="140">task_struct</text></g>
    <g class="node node--call"><rect x="170" y="30" width="131" height="40" rx="8" /><text x="235" y="50">files_struct</text></g>
    <g class="node node--call"><rect x="330" y="30" width="121" height="40" rx="8" /><text x="390" y="50">fd table</text></g>
    <g class="node node--call"><rect x="480" y="30" width="111" height="40" rx="8" /><text x="535" y="50">file</text></g>
    <g class="node node--call"><rect x="620" y="30" width="119" height="40" rx="8" /><text x="679" y="50">dentry</text></g>
    <g class="node node--call"><rect x="170" y="130" width="131" height="40" rx="8" /><text x="235" y="150">fs_struct</text></g>
    <g class="node node--ok"><rect x="480" y="130" width="259" height="40" rx="8" /><text x="609" y="150">dentry + mount</text></g>
    <g class="node node--call"><rect x="170" y="230" width="131" height="40" rx="8" /><text x="235" y="250">nsproxy</text></g>
    <g class="node node--call"><rect x="330" y="230" width="121" height="40" rx="8" /><text x="390" y="250">mnt_ns</text></g>
    <g class="node node--ok"><rect x="480" y="230" width="259" height="40" rx="8" /><text x="609" y="250">tree of struct mount</text></g>
  </svg>
  <figcaption>Top: fd to file to dentry (then the inode). Middle: where / and . point. Bottom: which mounts exist</figcaption>
</figure>

## files_struct and the fd table

`struct files_struct` (`include/linux/fdtable.h`) is the table of descriptors. Its core is a `struct fdtable`:

```c
/* simplified from include/linux/fdtable.h */
struct fdtable {
	unsigned int max_fds;            /* slots in the table */
	struct file __rcu **fd;          /* fd[n] is descriptor n */
	unsigned long *close_on_exec;    /* bitmap: O_CLOEXEC */
	unsigned long *open_fds;         /* bitmap: slot in use */
	unsigned long *full_fds_bits;    /* bitmap: word of open_fds is full */
};
```

A file descriptor is nothing more than an **index into `fd[]`**. `files_struct` begins with a small table built in (`fd_array`, `NR_OPEN_DEFAULT` slots: 64 on a 64-bit system) so a typical process never allocates one. When it needs descriptor 64, `expand_files()` (`fs/file.c`) allocates a bigger table and switches to it under RCU, so a reader on another CPU isn't disturbed.

| Operation | Function | What happens |
|---|---|---|
| `open()` | `get_unused_fd_flags()`, then `fd_install()` | find the lowest free slot using the bitmaps, reserve it, later store the `struct file` there |
| `read(fd)` | `fget()` and friends | index the table, take a reference on the file |
| `close(fd)` | `close_fd()` | clear the slot and bits, `fput()` the file |
| `execve()` | `close_cloexec_files()` | close every slot whose `close_on_exec` bit is set |

The bitmaps are why finding the lowest free number is fast: `full_fds_bits` marks the words that are full, so the search skips them. The limits are the soft limit `RLIMIT_NOFILE` (`ulimit -n`) and the system-wide `fs.nr_open`. A lookup by `fget()` runs under RCU without taking `file_lock`, which is now needed only when the table changes.

## fs_struct and namespaces

`struct fs_struct` (`include/linux/fs_struct.h`) is small: `root` and `pwd`, both a `struct path`, the process's `umask`, and a `seqlock` for reading them consistently. `chdir()` changes `pwd`. `chroot()` changes `root`: it doesn't change any mount, it only changes where *this process's* walk starts for a `/`. A path walk begins in `path_init()` by reading one of these two. (The book's `fs_struct` also has a `count` and a read-write lock; the reference count is now `users` and reads use the seqlock.)

The mounts a process sees come from `task->nsproxy->mnt_ns`. The book puts a mount namespace pointer straight into the process descriptor; today it sits one step further, in `nsproxy`, which also holds the UTS, IPC, PID, network, time and cgroup namespaces. Two processes in different mount namespaces can have a different mount tree under the same `/`. That is how a container gets its own root without any virtual machine.

## Sharing between threads

All three are shared or copied at `clone()` time, depending on a flag (`copy_files()`, `copy_fs()` and `copy_namespaces()`, which `copy_process()` calls; see [fork & copy-on-write]({{ site.baseurl }}{% link _modules/20-05-fork.md %})):

| Flag | If set | If not set |
|---|---|---|
| `CLONE_FILES` | child uses the same `files_struct` (count goes up) | `dup_fd()` copies the table; both point to the same `struct file`s |
| `CLONE_FS` | child shares root, cwd and umask: a `chdir()` in one thread affects all | `fs_struct` is copied |
| `CLONE_NEWNS` | child gets a copy of the mount namespace | namespace is shared |

Threads are made with all of them set ([Threads and kernel threads]({{ site.baseurl }}{% link _modules/20-06-threads-and-kthreads.md %})), so `open()` in one thread gives a descriptor valid in all. A forked child copies the table, so descriptors keep working but later `open()` or `close()` calls are independent. The files themselves are shared, which is why the offset is shared too. `unshare()` can detach a running task from a table it shares.

## Try it

The descriptor table as the kernel exposes it:

```
$ ls -l /proc/self/fd
lrwx------ 1 ana ana 64 Dec 22 10:31 0 -> /dev/pts/0
lrwx------ 1 ana ana 64 Dec 22 10:31 1 -> /dev/pts/0
lrwx------ 1 ana ana 64 Dec 22 10:31 2 -> /dev/pts/0
lr-x------ 1 ana ana 64 Dec 22 10:31 3 -> /proc/5120/fd
```

Prove that threads share one `files_struct`: a descriptor opened in a thread shows up in the main thread.

```
$ python3 -c "
import os, threading
keep = []
t = threading.Thread(target=lambda: keep.append(open('/etc/hostname')))
t.start(); t.join()
print('opened in thread: fd', keep[0].fileno())
print(sorted(os.listdir('/proc/self/fd')))"
opened in thread: fd 3
['0', '1', '2', '3', '4']
```

The mount view of one process, and its namespace id (two processes with the same link share a mount namespace):

```
$ head -2 /proc/self/mountinfo
24 1 8:1 / / rw,relatime shared:1 - ext4 /dev/sda1 rw
25 24 0:6 / /sys rw,nosuid,nodev,noexec,relatime shared:2 - sysfs sysfs rw
$ readlink /proc/self/ns/mnt /proc/1/ns/mnt
mnt:[4026531841]
mnt:[4026531841]
```

Give a command its own mount namespace and the id changes (needs root):

```
$ sudo unshare -m readlink /proc/self/ns/mnt
mnt:[4026532612]
```

> **Key idea:** a task reaches the VFS through three pointers: `files` (descriptor number to `struct file`), `fs` (root and cwd) and `nsproxy` (mount namespace). `clone()` flags decide whether each is shared or copied, which is the difference between a thread and a process.
