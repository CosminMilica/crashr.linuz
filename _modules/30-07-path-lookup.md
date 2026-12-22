---
title: "Path lookup"
order: 7
level: vfs
summary: "How the kernel turns a path string into a dentry: the dentry cache, the walk one component at a time, and the two modes, RCU-walk and REF-walk."
topics: ["path walk", "dcache", "RCU-walk", "openat2()"]
takeaways:
  - "Path lookup walks one component at a time: a dentry cache hit is one hash, a miss calls the directory's `->lookup()`."
  - "A `struct path` pairs a dentry with its `vfsmount`, because the same filesystem can be mounted twice."
  - "RCU-walk is tried first: no locks, no references, and each dentry's `d_seq` is rechecked to detect concurrent renames."
  - "If RCU-walk would sleep or sees a change, it falls back to REF-walk, which takes references and can sleep."
  - "`openat2()` `RESOLVE_*` flags such as `RESOLVE_BENEATH` and `RESOLVE_NO_SYMLINKS` limit what the walk may follow."
---

## The dentry cache

Resolving a path is the most common thing the VFS does, so the dentries from the last module are kept in a cache with three parts:

| Part | What it does | Where |
|---|---|---|
| **hash table** | find a dentry from (parent, name) in one step | `dentry_hashtable`, `fs/dcache.c` |
| **LRU list** | unused dentries, per filesystem, oldest freed first under pressure | `s_dentry_lru` in the superblock |
| **inode link** | each dentry points to its inode and pins it in memory | `d_inode` |

The hash is computed from the name salted with the parent dentry, so `/a/x` and `/b/x` land in different buckets. The table is sized at boot from the amount of RAM. A hit costs one hash, a short chain walk and a name compare. A miss asks the filesystem to look in its directory (`->lookup()` in the inode operations from the Inodes module) and adds the answer to the cache, positive or negative.

Because lookups are checked here first, the dcache also speeds up things that have no disk at all: `/proc`, `/sys` and tmpfs are served by the same code.

## Walking a path

`open("/home/ana/a.txt")` runs this loop, in `fs/namei.c`:

| Step | Function | What happens |
|---|---|---|
| 1 | `path_init()` | pick the start: `/` (from `fs_struct`), the current directory, or the `dirfd` of an `*at()` call |
| 2 | `link_path_walk()` | loop over every component except the last |
| 3 | `may_lookup()` | does the caller have execute (search) permission on this directory? |
| 4 | `hash_name()` | cut out the next name and hash it |
| 5 | `walk_component()` | find the dentry: `lookup_fast()` in the cache, else `lookup_slow()` |
| 6 | `step_into()` | cross a mount point, follow a symlink, move on |
| 7 | the last component | handled by the caller: for `open`, `do_open()` makes the file |

`lookup_slow()` allocates a new dentry with `d_alloc_parallel()` and calls the directory's `->lookup()`. "Parallel" means several threads can look up different names in one directory at once; the new dentry is marked in-lookup until the filesystem fills it.

The walk state lives in a `struct nameidata` on the stack. Its core is a **`struct path`**, which you will see everywhere in the VFS:

```c
/* include/linux/path.h */
struct path {
	struct vfsmount *mnt;    /* which mounted filesystem */
	struct dentry *dentry;   /* where in it */
};
```

A dentry alone is not enough: the same filesystem can be mounted twice, so the VFS pairs the dentry with the mount it was reached through. In `step_into()`, a dentry with `DCACHE_MOUNTED` set is a mount point, and the walk jumps to the root of what is mounted there.

## RCU-walk and REF-walk

The book describes one lookup, taking a reference on each dentry as it goes. That is **REF-walk**, and it is slow on many cores: every reference is an atomic write to a shared cache line, so all threads opening `/usr/lib/...` fight over the same `usr` dentry.

Since then lookup got a second mode, **RCU-walk**, and it is tried first. It takes no locks and no references and writes nothing:

| | RCU-walk | REF-walk |
|---|---|---|
| holds | `rcu_read_lock()` only | a reference on the current dentry and mount |
| protects against changes by | a sequence count, `d_seq`, in each dentry | locks and references |
| can sleep | no | yes |
| set by | `LOOKUP_RCU` in `nd->flags` | flag absent |

In RCU-walk the walker reads the dentry's `d_seq` before and checks it again after (see [Seqlocks]({{ site.baseurl }}{% link _modules/27-08-seqlocks.md %})). If it changed, a concurrent rename or unlink happened and what was read may be garbage, so the walk gives up. It also gives up when it would have to sleep, for instance when the name isn't cached and the filesystem has to be asked, or when a `d_revalidate()` returns `-ECHILD`.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="A path lookup starts in RCU-walk mode, which uses no locks. If every component is found in the cache it finishes. If a component is missing, a sequence count changes or a callback asks for it, try_to_unlazy takes references and the walk continues in REF-walk mode from the same place. If even that fails the whole lookup restarts in REF-walk mode from the beginning. REF-walk may sleep and call the filesystem, and returns ESTALE for a retry with revalidation.">
    <defs><marker id="vfs-walk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 40H278" marker-end="url(#vfs-walk-head)" />
    <path class="edge" d="M441 40H558" marker-end="url(#vfs-walk-head)" />
    <path class="edge" d="M361 60V128" marker-end="url(#vfs-walk-head)" />
    <path class="edge" d="M441 150H558" marker-end="url(#vfs-walk-head)" />
    <path class="edge" d="M361 170V210H161" marker-end="url(#vfs-walk-head)" />
    <text class="edge-label" x="220" y="30">start</text>
    <text class="edge-label" x="500" y="30">all cached</text>
    <text class="edge-label" x="480" y="98">miss or seq changed</text>
    <text class="edge-label" x="500" y="140">refs taken</text>
    <text class="edge-label" x="260" y="200">restart</text>
    <g class="node node--proc"><rect x="1" y="20" width="160" height="40" rx="8" /><text x="81" y="40">openat(path)</text></g>
    <g class="node node--call"><rect x="281" y="20" width="160" height="40" rx="8" /><text x="361" y="40">RCU-walk</text></g>
    <g class="node node--ok"><rect x="560" y="20" width="179" height="40" rx="8" /><text x="649" y="40">dentry found</text></g>
    <g class="node node--call"><rect x="281" y="130" width="160" height="40" rx="8" /><text x="361" y="150">try_to_unlazy</text></g>
    <g class="node node--muted"><rect x="560" y="130" width="179" height="40" rx="8" /><text x="649" y="150">go on: REF-walk</text></g>
    <g class="node node--muted"><rect x="1" y="190" width="160" height="40" rx="8" /><text x="81" y="210">REF-walk, redo</text></g>
  </svg>
  <figcaption>RCU-walk is the fast path; REF-walk is the fallback, never the other way round</figcaption>
</figure>

When RCU-walk can't continue it calls `try_to_unlazy()`, which takes real references on the current dentry and mount (`legitimize_path()`) and leaves the RCU section. If that works, the walk carries on in REF-walk from the same spot. If a reference can't be taken, the walk returns `-ECHILD` and the caller starts over in REF-walk. That retry is in `do_file_open()` and `filename_lookup()`; a final `-ESTALE` (a network filesystem's cached entry was stale) retries once more with `LOOKUP_REVAL`. The book's `do_filp_open()` has been renamed.

The result: walking `/usr/lib/x86_64-linux-gnu/libc.so.6` on a warm cache writes nothing shared until the very end, so it scales across CPUs. `Documentation/filesystems/path-lookup.rst` tells the full story, symlinks included.

## Limiting the walk: openat2()

`openat2()` takes `RESOLVE_*` flags (`include/uapi/linux/openat2.h`) that make the walk refuse tricks: `RESOLVE_NO_XDEV` (no mount crossing), `RESOLVE_NO_MAGICLINKS`, `RESOLVE_NO_SYMLINKS`, `RESOLVE_BENEATH` (no escaping the start directory), `RESOLVE_IN_ROOT` (treat the start as `/`) and `RESOLVE_CACHED` (fail with `EAGAIN` instead of touching the disk, which is RCU-walk only).

## Try it

Watch one `ls -l` resolve a name. `newfstatat` takes the path, so it runs the walk; the `openat` calls load libraries and read the files `ls` needs:

```
$ strace -e trace=openat,newfstatat ls -l /etc/hostname
openat(AT_FDCWD, "/etc/ld.so.cache", O_RDONLY|O_CLOEXEC) = 3
openat(AT_FDCWD, "/lib/x86_64-linux-gnu/libc.so.6", O_RDONLY|O_CLOEXEC) = 3
newfstatat(AT_FDCWD, "/etc/hostname", {st_mode=S_IFREG|0644, st_size=13, ...}, AT_SYMLINK_NOFOLLOW) = 0
openat(AT_FDCWD, "/etc/passwd", O_RDONLY|O_CLOEXEC) = 3
```

Each of those path strings goes through the loop above. Count dentry allocations while you list a big tree twice: the first run allocates, the second hits the cache.

```
$ sudo bpftrace -e 'kprobe:d_alloc { @ = count(); }' -c 'ls -R /usr > /dev/null'
@: 18462
$ sudo bpftrace -e 'kprobe:d_alloc { @ = count(); }' -c 'ls -R /usr > /dev/null'
@: 37
```

The table size is printed at boot:

```
$ sudo dmesg | grep -i 'dentry cache'
[    0.062115] Dentry cache hash table entries: 1048576 (order: 11, 8388608 bytes, linear)
```

> **Key idea:** a path lookup is a loop over components that hits the dentry cache first and the filesystem only on a miss. It runs in RCU-walk, which takes no locks or references, and falls back to the slower REF-walk when it can't prove its reads are still valid.
