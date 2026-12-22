---
title: "Mounts & types"
order: 9
level: vfs
summary: "file_system_type and how a filesystem registers itself, the mount objects that graft it into the tree, and the new mount API built from fsopen, fsconfig and fsmount."
topics: ["file_system_type", "struct mount", "fsopen()", "mount namespaces"]
takeaways:
  - "A `file_system_type` is a recipe registered by name with `register_filesystem()`; the list is `/proc/filesystems`."
  - "Each mount is a `struct mount` (wrapping a `vfsmount`) that grafts a superblock onto a dentry; one superblock can have many."
  - "Mount flags are per mount, so a read-only bind mount of a read-write filesystem is possible."
  - "Shared mounts propagate to peers, slave ones only receive, private ones neither; containers switch off sharing first."
  - "The new API splits mounting into `fsopen`, `fsconfig`, `fsmount`, `move_mount`, so each option gets its own error."
---

## A filesystem type

Each kind of filesystem (ext4, tmpfs, proc, overlayfs) is described by one `struct file_system_type` (`include/linux/fs.h`). A type is a recipe, not a mounted filesystem: you can mount ext4 ten times and it is still one type.

```c
/* simplified from fs/ramfs/inode.c */
static struct file_system_type ramfs_fs_type = {
	.name            = "ramfs",
	.init_fs_context = ramfs_init_fs_context,
	.kill_sb         = ramfs_kill_sb,
	.fs_flags        = FS_USERNS_MOUNT,
};
```

| Field | Meaning |
|---|---|
| `name` | the string you give to `mount -t` |
| `init_fs_context` | called at the start of a mount: sets up the configuration and says how to parse options |
| `kill_sb` | called when the last mount goes: free the superblock |
| `fs_flags` | `FS_REQUIRES_DEV` (needs a block device), `FS_USERNS_MOUNT` (root of a user namespace may mount it), `FS_ALLOW_IDMAP`, and more |
| `fs_supers` | list of the superblocks of this type |

At init, or at module load, the filesystem calls `register_filesystem()` (`fs/filesystems.c`), which adds the type to a global list; `unregister_filesystem()` removes it. That list is `/proc/filesystems`. When `mount -t xfs` arrives and xfs isn't listed, `get_fs_type()` tries to load the module `fs-xfs`.

The book's type has a `get_sb()` method that returns a superblock. It is gone: `init_fs_context()` replaced it, and the superblock is made later through the context. A simple type like tmpfs calls `get_tree_nodev()` from its `get_tree`; a disk type calls `get_tree_bdev()`.

## Two structures per mount

A mount is one filesystem attached at one place. The kernel keeps two structures for it:

| Struct | Seen by | Holds |
|---|---|---|
| `struct vfsmount` (`include/linux/mount.h`) | the whole VFS | `mnt_root` (root dentry), `mnt_sb` (superblock), `mnt_flags` (`nosuid`, `ro`, ...) |
| `struct mount` (`fs/mount.h`) | `fs/namespace.c` only | it *contains* a `vfsmount`, plus the parent mount, the dentry it sits on, the namespace, the id, and propagation lists |

`struct path` from the Path lookup module is `(vfsmount, dentry)`: the mount says *which instance*, the dentry says *where in it*. Mounting a filesystem on `/mnt` links a new `struct mount` to the dentry of `/mnt` and sets `DCACHE_MOUNTED` on that dentry. The next walk through `/mnt` sees the flag and jumps to the new mount's root.

The same superblock can be mounted many times: with `mount --bind`, or after a bind mount into a container, there are several `struct mount`s but one superblock. Each has its own flags, so a read-only bind mount of a read-write filesystem is possible.

Mounts belong to a **mount namespace** (`struct mnt_namespace`), and each has a `mnt_id`. Every mount has a propagation type: **shared** mounts send mounts and unmounts to their peers, **slave** ones only receive, **private** ones neither. The default on most systems is shared, which is why a container runtime that gives a container its own mount namespace first marks it slave or private (see [Containers]({{ site.baseurl }}{% link _modules/17-02-containers.md %})); otherwise the container's mounts would leak back to the host. `Documentation/filesystems/sharedsubtree.rst` has the rules.

## The new mount API

The classic `mount(2)` takes one string for the source, one for the target, one for the type and one blob of options. The filesystem has to parse that blob itself, and errors come back as a bare `EINVAL`. Since 5.2 there is a step-by-step API; the old call is now a wrapper over the same code (`path_mount()` in `fs/namespace.c`):

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="The new mount API is a sequence of system calls. fsopen creates a filesystem context and returns a file descriptor. fsconfig sets options one at a time and then creates the superblock. fsmount turns the context into a detached mount and returns a second file descriptor. move_mount attaches that mount to a place in the tree.">
    <defs><marker id="vfs-mnt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 50H198" marker-end="url(#vfs-mnt-head)" />
    <path class="edge" d="M361 50H388" marker-end="url(#vfs-mnt-head)" />
    <path class="edge" d="M541 50H568" marker-end="url(#vfs-mnt-head)" />
    <text class="edge-label" x="90" y="100">fs context fd</text>
    <text class="edge-label" x="280" y="100">options, then CREATE</text>
    <text class="edge-label" x="465" y="100">mount fd</text>
    <text class="edge-label" x="650" y="100">attached</text>
    <g class="node node--proc"><rect x="1" y="30" width="170" height="40" rx="8" /><text x="86" y="50">fsopen("ext4")</text></g>
    <g class="node node--proc"><rect x="200" y="30" width="161" height="40" rx="8" /><text x="280" y="50">fsconfig()</text></g>
    <g class="node node--proc"><rect x="390" y="30" width="151" height="40" rx="8" /><text x="465" y="50">fsmount()</text></g>
    <g class="node node--ok"><rect x="570" y="30" width="169" height="40" rx="8" /><text x="654" y="50">move_mount()</text></g>
  </svg>
  <figcaption>Each step has its own error, and the mount exists, unattached, before it is placed</figcaption>
</figure>

| Call | What it does | In the tree |
|---|---|---|
| `fsopen(name, flags)` | start configuring a filesystem type; returns a context fd | `fs/fsopen.c` |
| `fsconfig(fd, cmd, key, value, aux)` | set a string, a flag, a path or a file as an option; `FSCONFIG_CMD_CREATE` builds the superblock | `fs/fsopen.c` |
| `fsmount(fd, flags, attr_flags)` | make a mount from the context and return a *mount fd* | `fs/namespace.c` |
| `move_mount(from, ..., to, ..., flags)` | attach a detached mount, or move an attached one | `fs/namespace.c` |
| `open_tree(dfd, path, flags)` | get an fd for an existing mount; with `OPEN_TREE_CLONE`, a detached copy, which is a bind mount you can place later | `fs/namespace.c` |
| `fspick()` | open an existing superblock to change its options | `fs/fsopen.c` |
| `mount_setattr()` | change flags (read-only, `nosuid`, idmap) on a mount or a whole subtree | `fs/namespace.c` |

What this buys: options are separate calls, so a bad one gets its own error (and a message the program can read from the context fd); a mount can be built and checked *before* it appears in the tree; and the mount fd can be passed to another process. A runtime can use it to build a container's root filesystem without ever exposing it on the host. Newer kernels also add `statmount()` and `listmount()` to read mount information without parsing `/proc`.

## Try it

The types the kernel knows. `nodev` means there is no backing device:

```
$ head -5 /proc/filesystems
nodev	sysfs
nodev	tmpfs
nodev	bdev
nodev	proc
nodev	cgroup
```

Each line of `mountinfo` is one `struct mount`: its `mnt_id`, its parent id, the root inside the filesystem, the mount point, flags and the propagation type (`shared:N`):

```
$ head -3 /proc/self/mountinfo
24 1 8:1 / / rw,relatime shared:1 - ext4 /dev/sda1 rw
25 24 0:6 / /sys rw,nosuid,nodev,noexec,relatime shared:2 - sysfs sysfs rw
26 24 0:5 / /proc rw,nosuid,nodev,noexec,relatime shared:12 - proc proc rw
$ findmnt -o TARGET,SOURCE,FSTYPE,PROPAGATION | head -4
TARGET SOURCE    FSTYPE PROPAGATION
/      /dev/sda1 ext4   shared
├─/sys sysfs     sysfs  shared
├─/proc proc     proc   shared
```

Mount a 1 MiB tmpfs with the new API, from Python (system call numbers 429 to 432 are the same on x86-64 and arm64). Run it as root, in a throwaway container or VM, because it mounts on `/mnt`:

```
$ cat nm.py
import ctypes
sc = ctypes.CDLL(None, use_errno=True).syscall
fs = sc(430, b"tmpfs", 1)                 # fsopen("tmpfs", FSOPEN_CLOEXEC)
sc(431, fs, 1, b"size", b"1m", 0)         # fsconfig(FSCONFIG_SET_STRING)
sc(431, fs, 6, None, None, 0)             # fsconfig(FSCONFIG_CMD_CREATE)
mnt = sc(432, fs, 1, 0)                   # fsmount(FSMOUNT_CLOEXEC)
sc(429, mnt, b"", -100, b"/mnt", 4)       # move_mount(..., MOVE_MOUNT_F_EMPTY_PATH)
$ sudo strace -e trace=fsopen,fsconfig,fsmount,move_mount python3 nm.py
fsopen("tmpfs", FSOPEN_CLOEXEC)         = 3
fsconfig(3, FSCONFIG_SET_STRING, "size", "1m", 0) = 0
fsconfig(3, FSCONFIG_CMD_CREATE, NULL, NULL, 0) = 0
fsmount(3, FSMOUNT_CLOEXEC, 0)          = 4
move_mount(4, "", AT_FDCWD, "/mnt", MOVE_MOUNT_F_EMPTY_PATH) = 0
$ findmnt /mnt
TARGET SOURCE FSTYPE OPTIONS
/mnt   none   tmpfs  rw,relatime,size=1024k
```

The `mount` command from util-linux 2.39 still makes the old `mount()` call for a plain `mount -t tmpfs`, so strace won't show these calls for it.

> **Key idea:** a `file_system_type` registers a filesystem by name; each mount is a `struct mount` (with its public `vfsmount`) that grafts a superblock onto a dentry, inside a mount namespace. The new API splits mounting into `fsopen`, `fsconfig`, `fsmount` and `move_mount`.
