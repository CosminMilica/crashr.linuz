---
title: "VFS objects"
order: 3
level: vfs
summary: "The four objects behind every open file, super_block, inode, dentry and file, and the function-pointer tables that make them objects in C."
topics: ["super_block", "inode", "dentry", "struct file", "operations tables"]
takeaways:
  - "Four objects: `super_block` is which filesystem, `inode` which file, `dentry` which name, `file` who has it open."
  - "Many dentries can lead to one inode (hard links), and many `file`s can share one dentry."
  - "Objects in C are data plus a pointer to a shared table of function pointers, such as `i_op`, `s_op` and `f_op`."
  - "A `NULL` method means unsupported or use the default."
  - "Filesystems embed the VFS struct in a bigger one (ext4's `vfs_inode`) and get back with `container_of()`."
---

## Four objects, four roles

The VFS turns the Unix model into four kinds of C structure. Each answers one question:

| Object | Struct | Question it answers | One per |
|---|---|---|---|
| superblock | `struct super_block` | *which filesystem?* | mounted filesystem instance |
| inode | `struct inode` | *which file, and what do we know about it?* | file (in memory, when in use) |
| dentry | `struct dentry` | *which name led here?* | path component that was looked up |
| file | `struct file` | *who has it open, and where are they in it?* | `open()` call |

The distinctions matter. Many names (dentries) can lead to one inode: hard links. Many open files can share one dentry: two programs opening the same path. A directory has no object of its own; it is an inode with a directory `i_op` and `i_fop`.

Where they are defined today:

| Struct | File |
|---|---|
| `super_block`, `super_operations` | `include/linux/fs/super_types.h` |
| `inode`, `inode_operations`, `file`, `file_operations` | `include/linux/fs.h` |
| `dentry`, `dentry_operations` | `include/linux/dcache.h` |

> **Note:** the book puts `super_block` in `<linux/fs.h>`. Newer kernels moved it, with `super_operations`, into `include/linux/fs/super_types.h`. Code still includes `<linux/fs.h>`, which pulls it in.

## How they link

<figure class="flow" style="--w: 802px">
  <svg viewBox="-10 -14 802 224" role="img" aria-label="A struct file points to a dentry through f_path and to its inode through f_inode. The dentry points to its inode through d_inode. The inode points to its superblock through i_sb. Each object also points to its own operations table: file to file_operations, dentry to dentry_operations, inode to inode_operations, superblock to super_operations.">
    <defs><marker id="vfs-obj-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 70H218" marker-end="url(#vfs-obj-head)" />
    <path class="edge" d="M350 70H428" marker-end="url(#vfs-obj-head)" />
    <path class="edge" d="M560 70H638" marker-end="url(#vfs-obj-head)" />
    <path class="edge" d="M75 46C75 10 495 10 495 44" marker-end="url(#vfs-obj-head)" />
    <path class="edge" d="M75 96V150" marker-end="url(#vfs-obj-head)" />
    <path class="edge" d="M285 96V150" marker-end="url(#vfs-obj-head)" />
    <path class="edge" d="M495 96V150" marker-end="url(#vfs-obj-head)" />
    <path class="edge" d="M705 96V150" marker-end="url(#vfs-obj-head)" />
    <text class="edge-label" x="179" y="62">f_path</text>
    <text class="edge-label" x="389" y="62">d_inode</text>
    <text class="edge-label" x="599" y="62">i_sb</text>
    <text class="edge-label" x="285" y="0">f_inode</text>
    <text class="edge-label" x="95" y="126">f_op</text>
    <text class="edge-label" x="305" y="126">d_op</text>
    <text class="edge-label" x="515" y="126">i_op</text>
    <text class="edge-label" x="725" y="126">s_op</text>
    <g class="node node--proc"><rect x="10" y="46" width="130" height="50" rx="8" /><text x="75" y="64">struct file</text><text x="75" y="82">per open()</text></g>
    <g class="node node--call"><rect x="220" y="46" width="130" height="50" rx="8" /><text x="285" y="64">struct dentry</text><text x="285" y="82">per name</text></g>
    <g class="node node--call"><rect x="430" y="46" width="130" height="50" rx="8" /><text x="495" y="64">struct inode</text><text x="495" y="82">per file</text></g>
    <g class="node node--call"><rect x="640" y="46" width="130" height="50" rx="8" /><text x="705" y="64">super_block</text><text x="705" y="82">per mount</text></g>
    <g class="node node--muted"><rect x="-10" y="152" width="170" height="40" rx="8" /><text x="75" y="172">file_operations</text></g>
    <g class="node node--muted"><rect x="200" y="152" width="170" height="40" rx="8" /><text x="285" y="172">dentry_operations</text></g>
    <g class="node node--muted"><rect x="410" y="152" width="170" height="40" rx="8" /><text x="495" y="172">inode_operations</text></g>
    <g class="node node--muted"><rect x="620" y="152" width="170" height="40" rx="8" /><text x="705" y="172">super_operations</text></g>
  </svg>
  <figcaption>Each object carries a pointer to its own table of methods. A file also has a shortcut straight to the inode. The dentry's pointer to the superblock is left out.</figcaption>
</figure>

Follow `read(fd, ...)`. The task's descriptor table gives a `struct file`. Its `f_op` is a `file_operations` table (see the Files lesson later in this section, plain text for now). The file's `f_path.dentry` names the path it was opened with; `f_inode` is the inode. The inode's `i_sb` leads to the superblock, whose `s_op` knows how to talk to the filesystem as a whole.

## Objects in C

C has no classes. The kernel builds objects by hand: **data plus a pointer to a table of functions**. The table is a `struct` full of function pointers, and it is `const` and shared by all objects of a kind:

```c
/* simplified: how the VFS calls a method */
inode->i_op->unlink(dir, dentry);       /* filesystem-specific */
sb->s_op->statfs(dentry, &kstatfs);
file->f_op->read_iter(&kiocb, &iter);
```

Because C has no hidden `this`, the object is passed as the first argument, as `dir` and `sb` are above. Each filesystem writes its own table (`ext4_dir_inode_operations` in `fs/ext4/namei.c`, `ext4_sops` in `fs/ext4/super.c`) and points the object at it when it creates the object. Compare with C++: the table is a hand-made vtable, and "inheritance" is reusing generic helpers.

Two habits make this work:

- **Optional methods.** A `NULL` pointer means "not supported" or "use the default". `vfs_read()` checks both `read` and `read_iter`; other callers test the pointer first or fall back to a generic function such as the `simple_*` helpers in `fs/libfs.c`.
- **Embedding.** A filesystem rarely uses a bare `struct inode`. ext4 defines `struct ext4_inode_info` with a `struct inode vfs_inode` inside, allocates the larger object and hands the VFS a pointer to the inner part. `EXT4_I(inode)` gets back to the outer one with `container_of()`. Superblocks do the same through `s_fs_info`, a private pointer.

## What else the VFS has

Four objects are not all. The same section covers, in later lessons: the dentry cache, the `struct file_system_type` that registers each filesystem, `struct vfsmount` and `struct mount` for mount points, and the per-process `fs_struct` and file descriptor table (`files_struct`).

## Try it

Count the live objects of each kind. The `dentry` and inode caches are slab caches (needs root):

```
$ sudo grep -E '^(dentry|inode_cache|ext4_inode_cache|proc_inode_cache|filp|files_cache) ' /proc/slabinfo | awk '{print $1, $2}'
dentry 612480
inode_cache 18260
ext4_inode_cache 311204
proc_inode_cache 7102
filp 9345
files_cache 1840
```

`filp` holds `struct file` objects; `ext4_inode_cache` holds `ext4_inode_info`, the "inode plus ext4 extras".

See which file object each descriptor of a process is, and what it points to:

```
$ ls -l /proc/self/fd
lrwx------ 1 ana ana 64 Dec 22 10:11 0 -> /dev/pts/0
lrwx------ 1 ana ana 64 Dec 22 10:11 1 -> /dev/pts/0
lr-x------ 1 ana ana 64 Dec 22 10:11 3 -> /proc/1234/fd
```

Each line is a `struct file` whose `f_path` the kernel turns back into a path. `cat /proc/self/fdinfo/3` adds the `f_pos` and flags.

> **Key idea:** the VFS has four objects, super_block, inode, dentry and file, each a C struct with data plus a pointer to a table of methods. Filesystems fill in the tables, and the generic code calls through them.
