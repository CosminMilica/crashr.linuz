---
title: "Unix filesystem model"
order: 2
level: vfs
summary: "The four Unix ideas the VFS is built on: files, directories, inodes, superblocks and mount points, and how FAT and NFS pretend to have them."
topics: ["inode", "superblock", "mount point", "FAT", "NFS"]
takeaways:
  - "The VFS speaks Unix: files, directories, inodes, a superblock per filesystem, and mount points."
  - "A name is not part of the file: a directory entry maps a name to an inode number, so many names can share one inode."
  - "A directory is just a file whose content is (name, inode number) pairs."
  - "Mounting grafts one filesystem's root onto a directory, giving one tree; each mount namespace can have its own."
  - "Non-Unix filesystems (FAT, NFS, procfs) fake inodes in memory, and the VFS makes them look alike, not equally fast."
---

## The model the VFS expects

The VFS was written for Unix filesystems, so its vocabulary is Unix's. Before the C structures in the next lessons, here are the concepts they model. You met most of them from the user's side in [Filesystems]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %}) and [Inodes]({{ site.baseurl }}{% link _modules/04-06-inodes.md %}). This lesson adds what changes when you are the one implementing them.

| Concept | What it is | Where it lives on a classic Unix disk |
|---|---|---|
| **file** | an ordered string of bytes; no records, no structure the kernel cares about | data blocks |
| **directory** | a file whose content is a list of (name, inode number) pairs | data blocks, like any file |
| **inode** | the file's metadata: owner, mode, size, times, link count, where the data is | an inode table at a fixed place |
| **superblock** | metadata about the whole filesystem: block size, counts, free space, a magic number | a block at a known offset |
| **mount point** | a directory where another filesystem's tree is attached | the *parent* filesystem, as an ordinary directory |

Two ideas deserve a second look.

**A name is not part of the file.** The inode has no name. A directory entry maps a name to an inode number, and several entries can point at one inode: that is a hard link, and `i_nlink` counts them. Rename and unlink are directory operations; the file itself only goes away when the last link and the last open descriptor are gone.

**A directory is a file.** It has an inode, a size, permissions. To the VFS a directory is just an inode whose operations let you list and look up names. The same machinery opens, protects and caches both.

## One tree, many filesystems

DOS and Windows give every partition a drive letter, which leaks the hardware into the name. Unix keeps one tree. `mount` grafts the root of a filesystem onto a directory of another one, so a path crosses filesystem borders without the program noticing:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="A root filesystem on one disk has a directory called home. The home directory is a mount point where the root of a second filesystem, on another partition, is attached. The path /home/ana/notes.txt starts in the first filesystem and continues in the second.">
    <defs><marker id="vfs-model-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M110 40V68" marker-end="url(#vfs-model-head)" />
    <path class="edge" d="M110 108V128" marker-end="url(#vfs-model-head)" />
    <path class="edge" d="M220 90H388" marker-end="url(#vfs-model-head)" />
    <path class="edge" d="M490 40V68" marker-end="url(#vfs-model-head)" />
    <path class="edge" d="M490 108V128" marker-end="url(#vfs-model-head)" />
    <text class="edge-label" x="304" y="82">mounted on</text>
    <g class="node node--proc"><rect x="10" y="10" width="200" height="30" rx="8" /><text x="110" y="25">ext4 on /dev/sda1</text></g>
    <g class="node node--muted"><rect x="10" y="70" width="200" height="38" rx="8" /><text x="110" y="89">/home (empty dir)</text></g>
    <g class="node node--muted"><rect x="10" y="130" width="200" height="30" rx="8" /><text x="110" y="145">/etc, /usr, ...</text></g>
    <g class="node node--ok"><rect x="390" y="10" width="200" height="30" rx="8" /><text x="490" y="25">XFS on /dev/sdb1</text></g>
    <g class="node node--ok"><rect x="390" y="70" width="200" height="38" rx="8" /><text x="490" y="89">ana/</text></g>
    <g class="node node--ok"><rect x="390" y="130" width="200" height="30" rx="8" /><text x="490" y="145">notes.txt</text></g>
  </svg>
  <figcaption>The path <code>/home/ana/notes.txt</code> starts in ext4 and ends in XFS</figcaption>
</figure>

Linux lets each process have its own mount tree (a **mount namespace**), which is what containers use. Everyone starts with a copy of the parent's tree, so it usually looks like one global tree.

## Filesystems that are not Unix

FAT has no inodes. NFS has no on-disk layout at all. Procfs has no disk. The VFS doesn't change for them; their code must **fake the Unix model**:

| Filesystem | What it fakes |
|---|---|
| FAT (`vfat`) | no inodes, no owners, no hard links: it builds the `struct inode` in memory from the directory entry, uses mount options (`uid=`, `umask=`) for owner and mode, and makes up inode numbers |
| NFS | files are named by opaque *file handles* from the server; the client keeps an inode per handle and refreshes its attributes from the server |
| NTFS (and others) | metadata kept in a database; the driver turns records into inode fields |
| procfs, sysfs | no storage; inodes and directory contents are made when you look |
| FUSE | the inode answers come from a user-space program |

What does the VFS do when a filesystem can't supply a field? The filesystem chooses. It may store zero, copy one timestamp into another, or keep a value in memory only. A filesystem without `atime` can leave it equal to `mtime`.

> **Note:** the faking isn't free. NFS must ask the server whether its cached attributes are still valid. FAT has to scan a directory to find a name, because it has no index. The VFS makes all filesystems look alike, not equally fast.

## Why the model is enough

Everything in the VFS maps back to these five ideas. Opening a file is "walk the names, find an inode". Reading is "ask the inode's filesystem for bytes". Mounting is "attach one superblock's root to a directory". The rest of this section turns each idea into a kernel object.

## Try it

Look at the inode number of a file and of its hard link. Same inode, two names:

```
$ cd /tmp && echo hi > a && ln a b && ls -li a b
1311962 -rw-r--r-- 2 ana ana 3 Dec 22 10:02 a
1311962 -rw-r--r-- 2 ana ana 3 Dec 22 10:02 b
```

A directory is a file with an inode and a size; `.` and `..` are entries in it:

```
$ stat -c '%i %F %s' / /etc /etc/hostname
2 directory 4096
1048577 directory 4096
1311744 regular file 13
```

Each mounted filesystem has its own device number. On ext4 the root directory is inode 2; pseudo filesystems start at 1:

```
$ stat -c '%n dev=%D ino=%i' / /proc /dev/shm
/ dev=801 ino=2
/proc dev=4 ino=1
/dev/shm dev=19 ino=1
```

Each `dev=` is a different superblock, so a path that crosses a mount point changes device.

> **Key idea:** the VFS speaks Unix: files, directories as files, inodes for metadata, a superblock per filesystem, mount points to join trees. Non-Unix filesystems build those objects in memory from whatever they have.
