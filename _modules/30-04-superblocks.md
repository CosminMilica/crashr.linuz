---
title: "Superblocks"
order: 4
level: vfs
summary: "The super_block object, the super_operations methods that exist today (and the ones the book lists that are gone), and how a mount creates a superblock through fs_context."
topics: ["super_block", "super_operations", "fs_context", "fill_super"]
takeaways:
  - "A `struct super_block` is one mounted filesystem instance; the same device mounted twice shares one superblock."
  - "`s_fs_info` is the private pointer where a filesystem keeps its own data, and `s_op` points to its `super_operations`."
  - "The book's `s_dirt`, `write_super()` and `delete_inode()` are gone; `evict_inode()` and `sync_fs()` replaced them."
  - "Mounting builds a `fs_context`, driven by `fsopen()`, `fsconfig()`, `fsmount()`, ending in `get_tree()` and `fill_super()`."
  - "`get_tree_nodev()` is for filesystems without a device; `get_tree_bdev()` reuses an existing superblock for a mounted device."
---

## What a superblock object is

On disk, a superblock is a block that describes the filesystem: block size, size in blocks, magic number, free counts. In the kernel, `struct super_block` is the in-memory object for **one mounted filesystem instance**. Filesystems without a disk (tmpfs, procfs) build one from nothing. The code that allocates, finds and destroys superblocks is in `fs/super.c`.

Mounting the same device twice gives you one superblock and two mounts; two different devices give two superblocks, even with the same filesystem type.

## Key fields

The struct is large, and your filesystem touches only some of it. The fields worth knowing (simplified, see `include/linux/fs/super_types.h`):

| Field | Meaning |
|---|---|
| `s_type` | the `struct file_system_type` (ext4, xfs, ...) |
| `s_op` | the `super_operations` table (next section) |
| `s_dev`, `s_bdev` | device number, and the block device if there is one |
| `s_blocksize`, `s_blocksize_bits` | block size, as bytes and as a shift |
| `s_maxbytes` | largest file this filesystem can hold |
| `s_magic` | magic number (what `stat -f` shows as type) |
| `s_flags` | mount flags such as `SB_RDONLY` |
| `s_root` | the dentry of the filesystem's root directory |
| `s_inodes`, `s_inode_lru` | every inode of this filesystem, and the idle ones |
| `s_time_gran`, `s_time_min`, `s_time_max` | timestamp precision and range |
| `s_fs_info` | private pointer for the filesystem (ext4 keeps `struct ext4_sb_info` here) |
| `s_umount` | read-write semaphore held across mount, remount and unmount |

## What changed since the book

The book's struct has `s_dirt`, `s_lock`, `s_files` and dirty-inode lists (`s_dirty`, `s_io`, `s_more_io`). They are gone. Dirty inodes are tracked per backing device in the writeback code, and the per-superblock `s_dirt` flag with its `write_super()` method was removed once writeback replaced it. `s_op` is `const`. The unused-dentry list became `s_dentry_lru`, and idle inodes sit in `s_inode_lru`: both are `list_lru` structures (one list per NUMA node) that a per-superblock shrinker (`s_shrink`) empties under memory pressure.

## super_operations today

`struct super_operations` is the filesystem's interface for whole-filesystem and inode-lifecycle jobs. Most of the useful ones:

| Method | What the VFS asks |
|---|---|
| `alloc_inode` | allocate an inode object (the filesystem's bigger struct) |
| `free_inode` | free it after an RCU grace period |
| `destroy_inode` | tear down fs-specific parts first |
| `dirty_inode` | a flag changed: log it (journals do) |
| `write_inode` | write this inode's metadata out |
| `drop_inode` | last reference dropped: keep it cached or evict? |
| `evict_inode` | remove from memory: truncate pages, free blocks if `i_nlink == 0` |
| `put_super` | unmount is releasing the superblock |
| `sync_fs` | flush all filesystem metadata (`sync`, `syncfs()`) |
| `freeze_fs`, `unfreeze_fs` | quiesce for snapshots (`fsfreeze`, LVM) |
| `statfs` | fill in `struct kstatfs` for `statfs()` and `df` |
| `show_options` | print mount options for `/proc/mounts` |

The book lists several that no longer exist: `write_super`, `delete_inode`, `clear_inode` and `remount_fs`. Their jobs moved:

| In the book | Today |
|---|---|
| `delete_inode()`, `clear_inode()` | one method, `evict_inode()`, which does both jobs |
| `write_super()` | gone; use `sync_fs()` |
| `remount_fs()` | `reconfigure()` in `fs_context_operations` (below) |
| `show_options(seq, vfsmount)` | takes a `dentry` instead |

Newer entries: `freeze_super`/`thaw_super`, `nr_cached_objects` and `free_cached_objects` (let a filesystem take part in shrinking), `shutdown`, and `remove_bdev` for devices that disappear.

All of them are called in process context and may sleep. They are optional: the VFS does nothing, or uses a default, when the pointer is `NULL`. ext4's table is `ext4_sops` in `fs/ext4/super.c`.

## Creating a superblock: fs_context

The book calls a `get_sb()` method with a pile of strings. Newer kernels replaced that with the **mount API** (`Documentation/filesystems/mount_api.rst`). Mounting builds a `struct fs_context` that carries the filesystem type, the source and the parsed options. The `mount(8)` tool, or your own program, drives it with the system calls `fsopen()`, `fsconfig()`, `fsmount()` and `move_mount()` (see `fs/fsopen.c`, `fs/namespace.c`). The classic `mount()` call still works and does the same steps inside the kernel.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="Creating a superblock: init_fs_context allocates the context, parse_param handles each option, get_tree calls a helper such as get_tree_bdev or get_tree_nodev, which finds or allocates a super_block and calls the filesystem's fill_super. fill_super sets the fields and creates the root dentry. The result is a superblock with s_root set, ready to be attached at a mount point.">
    <defs><marker id="vfs-sb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 30H186" marker-end="url(#vfs-sb-head)" />
    <path class="edge" d="M330 30H366" marker-end="url(#vfs-sb-head)" />
    <path class="edge" d="M520 30H556" marker-end="url(#vfs-sb-head)" />
    <path class="edge" d="M650 50V90" marker-end="url(#vfs-sb-head)" />
    <path class="edge" d="M556 110H520" marker-end="url(#vfs-sb-head)" />
    <g class="node node--proc"><rect x="10" y="10" width="140" height="40" rx="8" /><text x="80" y="30">init_fs_context</text></g>
    <g class="node node--proc"><rect x="188" y="10" width="142" height="40" rx="8" /><text x="259" y="30">parse_param</text></g>
    <g class="node node--call"><rect x="368" y="10" width="152" height="40" rx="8" /><text x="444" y="30">get_tree</text></g>
    <g class="node node--call"><rect x="558" y="10" width="172" height="40" rx="8" /><text x="644" y="30">sget_fc (find/new)</text></g>
    <g class="node node--call"><rect x="558" y="92" width="172" height="40" rx="8" /><text x="644" y="112">fill_super</text></g>
    <g class="node node--ok"><rect x="258" y="92" width="262" height="40" rx="8" /><text x="389" y="112">ready to mount</text></g>
  </svg>
  <figcaption>The filesystem supplies three callbacks. Helpers in <code>fs/super.c</code> do the shared steps.</figcaption>
</figure>

The filesystem plugs in through `struct file_system_type`: a name, an `init_fs_context` function, a `kill_sb` function, and a list of the options it accepts. `register_filesystem()` (`fs/filesystems.c`) adds it to the list that `/proc/filesystems` prints.

The simplest real example is ramfs (`fs/ramfs/inode.c`):

```c
/* simplified from fs/ramfs/inode.c */
static int ramfs_fill_super(struct super_block *sb, struct fs_context *fc)
{
	sb->s_magic = RAMFS_MAGIC;
	sb->s_op    = &ramfs_ops;
	inode = ramfs_get_inode(sb, NULL, S_IFDIR | 0755, 0);
	sb->s_root = d_make_root(inode);   /* root dentry for the tree */
	return sb->s_root ? 0 : -ENOMEM;
}
static int ramfs_get_tree(struct fs_context *fc)
{
	return get_tree_nodev(fc, ramfs_fill_super);  /* no device */
}
```

`get_tree_nodev()` is for filesystems without a device. Disk filesystems call `get_tree_bdev(fc, ext4_fill_super)`, which opens the block device, reuses an existing superblock if the device is already mounted, and otherwise lets `fill_super` read the on-disk superblock. The old helpers `mount_bdev()` and `mount_nodev()` no longer exist in the tree.

> **Note:** `fill_super()` is where filesystem bugs and corrupt images bite: it parses untrusted bytes from disk. That is why fuzzing mounts is a well-known way to find kernel bugs.

## Try it

`stat -f` shows what comes from the superblock: type (`s_magic`), block size, and totals (`statfs`):

```
$ stat -f /
  File: "/"
    ID: 6e4a1c3b8d2f09a1 Namelen: 255     Type: ext2/ext3
Block size: 4096       Fundamental block size: 4096
Blocks: Total: 61202244   Free: 27518930   Available: 24391011
Inodes: Total: 15597568   Free: 14812093
```

(ext4 reports its magic as `ext2/ext3`.) Each line of `/proc/mounts` is one mount; `show_options` produced the last field:

```
$ grep -E ' / | /tmp ' /proc/mounts
/dev/nvme0n1p2 / ext4 rw,relatime,errors=remount-ro 0 0
tmpfs /tmp tmpfs rw,nosuid,nodev,size=8030276k,nr_inodes=1048576 0 0
```

Every filesystem type the kernel registered, one per `register_filesystem()` call:

```
$ wc -l /proc/filesystems; grep -c nodev /proc/filesystems
34 /proc/filesystems
22
```

> **Key idea:** a `super_block` is one mounted filesystem instance. The filesystem tells the VFS how to manage it through `super_operations`, and creates it through the `fs_context` steps that end in `get_tree()` and `fill_super()`.
