---
title: "Inodes"
order: 6
level: disks
summary: "Inside an ext filesystem: inodes, directory entries, hard links, link counts and the block bitmap."
topics: ["inode", "ls -i", "stat", "hard links"]
takeaways:
  - "An inode holds everything about a file except its name: type, permissions, owner, size, link count and data block locations."
  - "A directory is a list of name to inode number pairs, and the kernel follows a path one such entry at a time from the root inode."
  - "A hard link, made with `ln` without `-s`, is a second name for the same inode."
  - "The link count is how many entries point at an inode, and a file is freed only when it reaches 0."
  - "`ls -i` shows inode numbers and `stat -c '%i %h %n'` shows inode, link count and name."
---

## Inodes and data blocks

A traditional Unix filesystem has two parts:

| Part | What it holds |
|---|---|
| **data pool** | blocks with the contents of files and directories |
| **inode table** | one **inode** per file, found by its number: type, permissions, owner, size, link count and where its data blocks are |

An inode holds everything about a file **except its name**. Names live in directories: a directory is just a file whose data is a list of entries, each a **name → inode number** pair, including `.` (itself) and `..` (its parent).

Try it in any directory you own:

```
$ mkdir docs backup
$ echo hi > docs/a.txt
$ echo yo > docs/b.txt
$ ln docs/b.txt backup/b-copy.txt
$ ls -i docs backup
backup:
15 b-copy.txt

docs:
14 a.txt  15 b.txt
```

Your inode numbers will differ; only what they point to matters. `ln` without `-s` made a **hard link** (unlike the symbolic links in [Permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %})): a second directory entry for an inode that already exists. `b.txt` and `b-copy.txt` are the same file under two names.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 252" role="img" aria-label="The directory docs, inode 12, has entries a.txt pointing to inode 14 and b.txt pointing to inode 15. The directory backup, inode 13, has one entry, b-copy.txt, which also points to inode 15. Inode 14 is a file with one link, and its data block holds hi. Inode 15 is a file with two links, and its data block holds yo.">
    <defs><marker id="inode-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="band-label" x="2" y="12">Directory entries</text>
    <text class="band-label" x="320" y="12">Inodes</text>
    <text class="band-label" x="590" y="12">Data blocks</text>
    <g class="node node--muted"><rect x="1" y="28" width="250" height="122" rx="10" /><text x="126" y="46">docs/ (inode 12)</text></g>
    <g class="node node--proc"><rect x="14" y="64" width="224" height="34" rx="8" /><text x="126" y="81">a.txt → 14</text></g>
    <g class="node node--proc"><rect x="14" y="106" width="224" height="34" rx="8" /><text x="126" y="123">b.txt → 15</text></g>
    <g class="node node--muted"><rect x="1" y="166" width="250" height="80" rx="10" /><text x="126" y="184">backup/ (inode 13)</text></g>
    <g class="node node--proc"><rect x="14" y="202" width="224" height="34" rx="8" /><text x="126" y="219">b-copy.txt → 15</text></g>
    <path class="edge" d="M240 81H318" marker-end="url(#inode-head)" />
    <path class="edge" d="M240 123L318 166" marker-end="url(#inode-head)" />
    <path class="edge" d="M240 219L318 188" marker-end="url(#inode-head)" />
    <g class="node node--call"><rect x="320" y="58" width="190" height="48" rx="8" /><text x="415" y="73">inode 14</text><text x="415" y="92">file, 1 link</text></g>
    <g class="node node--call"><rect x="320" y="152" width="190" height="48" rx="8" /><text x="415" y="167">inode 15</text><text x="415" y="186">file, 2 links</text></g>
    <path class="edge" d="M512 82H588" marker-end="url(#inode-head)" />
    <path class="edge" d="M512 176H588" marker-end="url(#inode-head)" />
    <g class="node node--ok"><rect x="590" y="64" width="168" height="36" rx="8" /><text x="674" y="82">"hi"</text></g>
    <g class="node node--ok"><rect x="590" y="158" width="168" height="36" rx="8" /><text x="674" y="176">"yo"</text></g>
  </svg>
  <figcaption>Two names, one inode: that is a hard link, and why inode 15 has a link count of 2</figcaption>
</figure>

## Following a path

To open `/docs/b.txt`, the kernel walks from inode to directory data and back:

| Step | Kernel does |
|---|---|
| 1 | splits the path into `docs` and `b.txt` |
| 2 | starts at the **root inode** of the filesystem (number 2 on ext2/3/4) and reads its directory data |
| 3 | finds `docs → 12`; checks inode 12 is a directory and reads its data |
| 4 | finds `b.txt → 15`; inode 15 is a file |
| 5 | follows inode 15 to its data blocks |

`.` and `..` entries make it easy to move back up the tree.

## The link count

The **link count** is how many directory entries point at an inode. `ls -l` shows it in the second column; `stat` shows it too:

```
$ stat -c '%i %h %n' docs/a.txt docs/b.txt backup/b-copy.txt docs
14 1 docs/a.txt
15 2 docs/b.txt
15 2 backup/b-copy.txt
12 2 docs
```

(`%i` inode, `%h` link count, `%n` name.)

This is why deleting is called **unlinking**:

| You run | Kernel does | Result |
|---|---|---|
| `rm docs/a.txt` | removes the entry, inode 14 drops from 1 to 0 | nothing points to it: inode and data are freed |
| `rm docs/b.txt` | removes the entry, inode 15 drops from 2 to 1 | file stays, reachable as `backup/b-copy.txt` |

Directories count the same way. `docs` has 2: its entry in `/` and its own `.`. Every subdirectory adds 1 through its `..` entry. The root directory gets one extra, from the superblock, which says where the root inode is.

Experimenting with `ls -i` and `stat` is harmless and needs no root.

## Block allocation

To know which blocks are free, the filesystem keeps a **block bitmap**: one bit per data block, `0` free, `1` in use. Allocating or freeing a block is flipping a bit.

After an unclean shutdown, link counts or the bitmap may not match the inode table. `fsck` walks the whole tree, rebuilds the link counts and the bitmap, and compares them with what is on disk. Inodes it can't reach from any directory become files in `lost+found` (see [Filesystems & mounts]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %})).

## Seen from user space

Programs use files through system calls and normally don't care about any of this. `stat()` still returns inode numbers and link counts, mostly for compatibility. Not every filesystem has real inodes: VFS always fills in these fields, but on some filesystems they mean nothing, and Unix features may be missing. You can't make a hard link on `vfat`, for example, because its directories have no such concept. And with FUSE, the kernel just passes calls to a user process.

> **Deeper:** how the kernel does this, in Part II: [Inodes]({{ site.baseurl }}{% link _modules/30-05-inodes.md %}), [Dentries]({{ site.baseurl }}{% link _modules/30-06-dentries.md %}).

> **Key idea:** an inode is a file without its name; directories map names to inode numbers. A hard link is a second name for the same inode, and a file disappears only when its link count drops to 0.
