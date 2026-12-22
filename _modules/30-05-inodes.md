---
title: "Inodes"
order: 5
level: vfs
summary: "struct inode and its key fields, the inode_operations methods today (with idmapped mounts), and the inode cache that keeps hot inodes in memory."
topics: ["struct inode", "inode_operations", "icache", "idmapped mounts"]
takeaways:
  - "A `struct inode` exists in memory only while in use or cached; it holds metadata plus the `i_op` and `i_fop` tables."
  - "Name methods (`lookup`, `unlink`, `rename`) run on the parent directory inode; attribute methods like `getattr` on the file's own."
  - "Use accessors like `inode_get_mtime()` for timestamps, and change `i_nlink` only via `inc_nlink()` and `drop_nlink()`."
  - "`iget_locked()` returns the cached inode or a fresh `I_NEW` one the filesystem must fill from disk."
  - "`i_count` pins an inode, unused ones sit on an LRU, and the last `iput()` with `i_nlink` 0 deletes the file."
---

## The inode object

`struct inode` (`include/linux/fs.h`) holds everything the kernel needs to work with one file, directory, device node, pipe or socket. For a Unix-style filesystem it is filled from the on-disk inode you met in [Inodes]({{ site.baseurl }}{% link _modules/04-06-inodes.md %}). For others it is built from whatever exists, as the Unix model lesson showed.

An inode object exists in memory **only while it is in use or cached**. The disk has millions of inodes; the kernel holds the ones recently touched. It is created when a lookup first needs it and freed when memory is short or the file is deleted.

## Key fields

| Field | Meaning |
|---|---|
| `i_ino` | inode number, unique within the superblock (a `u64` today; the book has `unsigned long`) |
| `i_mode` | file type bits (`S_IFREG`, `S_IFDIR`, ...) plus permissions |
| `i_uid`, `i_gid` | owner, as `kuid_t` and `kgid_t` (user-namespace aware), not plain integers |
| `i_nlink` | number of hard links; change it only through `inc_nlink()`, `drop_nlink()` and friends |
| `i_size` | size in bytes; read it with `i_size_read()` on 32-bit and for lockless readers |
| `i_blocks`, `i_blkbits` | space used, block size |
| `i_atime_sec`, `i_mtime_sec`, `i_ctime_sec` and the `*_nsec` fields | the three timestamps |
| `i_sb` | the superblock |
| `i_op` | the `inode_operations` table |
| `i_fop` | default `file_operations` for files opened from this inode |
| `i_mapping` | the `address_space`: this file's page cache (`i_data` is the one embedded in the inode) |
| `i_state` | `I_NEW`, `I_DIRTY_*`, `I_FREEING` and so on |
| `i_count` | reference count |
| `i_rwsem` | the lock that serialises changes to the file or directory |
| `i_private` | private pointer for the filesystem or driver |

Where the book's struct differs from today's:

- **Timestamps** are no longer `struct timespec`. They are split into seconds and nanoseconds so the struct stays small. Never touch the fields; use the accessors `inode_get_mtime()` and `inode_set_mtime()`, `inode_get_ctime()`, `inode_get_atime()` and their setters.
- **`i_sem` and `i_alloc_sem`** are gone. One `i_rwsem` covers both: held exclusive for changes, shared for reads of a directory.
- **`i_list`** was split into `i_lru` (idle list), `i_io_list` (writeback list) and `i_sb_list` (the superblock's list of all inodes). `i_hash` still links the inode into the hash table.
- **`i_dnotify` and `inotify_watches`** were replaced by the shared `fsnotify` fields (`i_fsnotify_mask`, `i_fsnotify_marks`).
- **`i_pipe`, `i_bdev`, `i_cdev`** share a union with `i_link` and `i_dir_seq`, as the book describes. `i_bdev` is gone: block devices got their own inode wrapper.

Filesystems that lack a feature fill the field their own way. An inode representing a pipe has `i_pipe` set and an `i_fop` that moves bytes between tasks.

## inode_operations today

`i->i_op->unlink(dir, dentry)`: the table is `struct inode_operations`, in `include/linux/fs.h`. Methods for **names** run on the parent directory's inode, with a dentry for the name. Methods for **attributes** run on the file's own inode.

| Method | System call it serves | Called on |
|---|---|---|
| `lookup` | any path walk step | directory: find this name |
| `create`, `mknod`, `symlink` | `open(O_CREAT)`, `mknod`, `symlink` | directory: make a new inode |
| `mkdir`, `rmdir` | `mkdir`, `rmdir` | directory |
| `link`, `unlink` | `link`, `unlink` | directory |
| `rename` | `rename`, `renameat2` | both directories, with flags (`RENAME_NOREPLACE`, ...) |
| `get_link` | following a symlink | the symlink's inode |
| `permission` | any access check | the inode: may this task do this? |
| `getattr`, `setattr` | `stat`, `chmod`, `chown`, `truncate` | the inode |
| `listxattr` | `listxattr` | the inode |
| `get_acl`, `set_acl` | POSIX ACLs | the inode |
| `fileattr_get`, `fileattr_set` | `FS_IOC_GETFLAGS` (`chattr`, `lsattr`) | the inode |
| `atomic_open`, `tmpfile` | `open` with `O_TMPFILE` and network opens | directory |

ext4's directory table, `ext4_dir_inode_operations` in `fs/ext4/namei.c`, fills most of them.

The book's `truncate`, `follow_link` and `put_link`, `truncate_range`, `setxattr`, `getxattr` and `removexattr` are gone from the struct. Truncating is now a `setattr` with `ATTR_SIZE`. Symlinks use `get_link`. Extended attributes go through `xattr_handler` tables in the superblock (`s_xattr`), so filesystems no longer write the three methods. `fallocate` moved to `file_operations`.

### The mnt_idmap argument

Look at the signatures: most start with `const struct mnt_idmap *`. That is the **idmapped mount** mapping, which lets a mount show a different set of user and group IDs than the ones stored on disk (containers and home directories use it). A filesystem checks permission through helpers that translate IDs with that map. `struct nameidata` and the `vfsmount` arguments of the book are gone; `getattr` receives a `struct path` (mount plus dentry).

> **Note:** a filesystem opts in with the `FS_ALLOW_IDMAP` flag in its `file_system_type`. Without it, you can't create an idmapped mount of it.

## The inode cache

Reading an inode from disk costs I/O, so the VFS keeps them. Three structures cooperate (`fs/inode.c`):

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 160" role="img" aria-label="A lookup asks iget_locked for an inode number. If the inode is in the hash table, it is returned. If not, a new inode is allocated, marked I_NEW, filled from disk by the filesystem and added to the hash. When the last reference is dropped by iput, the inode goes to the LRU list. If the file has no links, evict_inode frees it. Under memory pressure the superblock shrinker evicts idle inodes.">
    <defs><marker id="vfs-ic-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 30H208" marker-end="url(#vfs-ic-head)" />
    <path class="edge" d="M360 30H418" marker-end="url(#vfs-ic-head)" />
    <path class="edge" d="M570 30H590" marker-end="url(#vfs-ic-head)" />
    <path class="edge" d="M642 50V100" marker-end="url(#vfs-ic-head)" />
    <path class="edge" d="M540 120H217" marker-end="url(#vfs-ic-head)" />
        <text class="edge-label" x="180" y="22">look in</text>
    <text class="edge-label" x="390" y="22">miss</text>
    <text class="edge-label" x="676" y="84">iput</text>
    <text class="edge-label" x="380" y="112">memory short or i_nlink == 0</text>
    <g class="node node--proc"><rect x="10" y="10" width="140" height="40" rx="8" /><text x="80" y="30">iget_locked</text></g>
    <g class="node node--call"><rect x="210" y="10" width="150" height="40" rx="8" /><text x="285" y="30">hash lookup</text></g>
    <g class="node node--call"><rect x="420" y="10" width="150" height="40" rx="8" /><text x="495" y="30">new + read</text></g>
    <g class="node node--ok"><rect x="592" y="10" width="100" height="40" rx="8" /><text x="642" y="30">in use</text></g>
    <g class="node node--muted"><rect x="540" y="100" width="150" height="40" rx="8" /><text x="615" y="120">LRU (idle)</text></g>
    <g class="node node--muted"><rect x="10" y="100" width="205" height="40" rx="8" /><text x="112" y="120">evict_inode, freed</text></g>
  </svg>
  <figcaption>A cached inode is found by hash; an idle one waits on the LRU until memory is needed</figcaption>
</figure>

- **The hash table** (`inode_hashtable`) finds an inode by superblock and inode number. Filesystems call `iget_locked(sb, ino)`. It returns the cached inode, or a fresh one marked `I_NEW` that the filesystem fills from disk before calling `unlock_new_inode()`. ext4 does this in `__ext4_iget()`.
- **The reference count** (`i_count`) pins an inode while a dentry or a file uses it. `iput()` drops a reference.
- **The LRU** (`s_inode_lru`) holds inodes that nobody uses. They stay in memory, which makes the next lookup fast, until the shrinker needs memory.

When the last reference goes and `i_nlink` is 0, the file is deleted: `evict()` calls `evict_inode()`, and the filesystem frees the blocks. Inodes live in a slab cache of their own: `ext4_inode_cache`, `xfs_inode`, and `inode_cache` for filesystems that use the generic allocator.

## Try it

One file's inode, as `stat` reads it through `getattr`:

```
$ stat /etc/hostname
  File: /etc/hostname
  Size: 13        	Blocks: 8          IO Block: 4096   regular file
Device: 8,2	Inode: 1310842     Links: 1
Access: (0644/-rw-r--r--)  Uid: (    0/    root)   Gid: (    0/    root)
Access: 2026-12-22 07:46:10.777569003 +0000
Modify: 2026-12-22 07:46:10.777569003 +0000
Change: 2026-12-22 07:46:10.778215545 +0000
```

How many inodes does a filesystem have and use? Note that running out of inodes gives `ENOSPC` even with free blocks:

```
$ df -i /
Filesystem      Inodes   IUsed    IFree IUse% Mounted on
/dev/nvme0n1p2 15597568  784871 14812697    5% /
```

The kernel's own counts: allocated inodes, and how many are unused (the numbers differ from `df`, which reads the disk):

```
$ cat /proc/sys/fs/inode-nr
866820	38820
```

Inode slab caches, as root. The first column is the cache, then objects in use and allocated:

```
$ sudo grep -E '^(inode_cache|ext4_inode_cache|xfs_inode|proc_inode_cache|shmem_inode_cache) ' /proc/slabinfo | awk '{print $1, $2, $3}'
inode_cache 8260 8554
ext4_inode_cache 558084 564079
proc_inode_cache 3332 6946
shmem_inode_cache 2128 2134
```

`ls -i` prints inode numbers; two names with the same number are hard links:

```
$ ls -i /etc/hostname
1310842 /etc/hostname
```

> **Key idea:** a `struct inode` is the in-memory copy of one file's metadata plus its `i_op` and `i_fop` tables. The VFS keeps used and recently used inodes in a hash table and LRU, and asks the filesystem to read, change or evict them through `inode_operations` and `super_operations`.
