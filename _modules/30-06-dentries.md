---
title: "Dentries"
order: 6
level: vfs
summary: "The dentry: one cached path component with a name, a parent and an inode. Its three states and the callbacks a filesystem can hook in."
topics: ["struct dentry", "dcache", "negative dentry", "dentry_operations"]
takeaways:
  - "A dentry links one name component to an inode; it exists only in memory and is rebuilt on lookup."
  - "A dentry is used (held), unused (cached on the LRU) or negative (`d_inode` is `NULL`, the name does not exist)."
  - "Negative dentries are cached on purpose, so a repeated lookup of a missing name never reaches the disk."
  - "The shrinker frees old unused dentries under memory pressure; a held dentry pins every parent above it."
  - "`d_revalidate()` lets network filesystems check cached dentries; setting `d_hash` or `d_compare` slows lookup for those dentries."
---

## A path is made of dentries

A path like `/home/ana/a.txt` is text. The kernel needs the *objects* behind it, and it needs them fast, because almost every system call that takes a name has to resolve it. The VFS keeps one **dentry** (directory entry) for each component it has met: `/`, `home`, `ana` and `a.txt` are four of them.

A dentry is the glue between a name and an inode:

| Part | What it holds |
|---|---|
| a name | `d_name`, one component only (`a.txt`, not the whole path) |
| a parent | `d_parent`, the dentry of the directory it lives in |
| an inode | `d_inode`, or `NULL` if the name is known not to exist |
| children | `d_children`, the dentries below it (for a directory) |
| a superblock | `d_sb`, the filesystem it belongs to |

Dentries are **not stored on disk**. A disk filesystem stores names inside directory blocks, in its own format. The dentry is built in memory the first time somebody looks the name up, and thrown away under memory pressure. That is why the book calls it a cache entry, not a file.

## struct dentry

The structure is in `include/linux/dcache.h`. Simplified:

```c
/* simplified from struct dentry, include/linux/dcache.h */
struct dentry {
	unsigned int d_flags;          /* DCACHE_* bits, entry type */
	seqcount_spinlock_t d_seq;     /* for lock-free (RCU) lookup */
	struct hlist_bl_node d_hash;   /* link in the hash table */
	struct dentry *d_parent;
	struct qstr d_name;            /* name, length and hash */
	struct inode *d_inode;         /* NULL = negative */
	const struct dentry_operations *d_op;
	struct super_block *d_sb;
	struct lockref d_lockref;      /* lock + reference count */
	struct list_head d_lru;        /* LRU list of unused dentries */
	struct hlist_head d_children;  /* our children */
};
```

The fields are ordered on purpose: the ones that the lock-free lookup reads (`d_flags`, `d_seq`, `d_hash`, `d_parent`, `d_name`, `d_inode`) share the first cache line. The next module shows why.

The book's version has `d_count` and `d_subdirs`. Today the count lives in `d_lockref`, a lock and a counter packed in one word so they can be updated together, and the child list is `d_children`. The entry type (directory, regular file, symlink, and so on) is stored in `d_flags`, so a lookup can tell what a name is without touching the inode.

## Three states

Every dentry is in one of three states:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="Top row: a dentry for an existing name is used while someone holds it. At the last dput it becomes unused on the LRU list. Using it again makes it used. Memory pressure frees it. Bottom row: a dentry for a missing name is negative; at the last dput it sits on the LRU as a negative dentry, and memory pressure frees it.">
    <defs><marker id="vfs-dent-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H238" marker-end="url(#vfs-dent-head)" />
    <path class="edge" d="M238 56H131" marker-end="url(#vfs-dent-head)" />
    <path class="edge" d="M371 40H478" marker-end="url(#vfs-dent-head)" />
    <path class="edge" d="M131 150H238" marker-end="url(#vfs-dent-head)" />
    <path class="edge" d="M371 150H478" marker-end="url(#vfs-dent-head)" />
    <text class="edge-label" x="185" y="26">last dput()</text>
    <text class="edge-label" x="185" y="78">used again</text>
    <text class="edge-label" x="425" y="26">pressure</text>
    <text class="edge-label" x="185" y="136">last dput()</text>
    <text class="edge-label" x="425" y="136">pressure</text>
    <g class="node node--proc"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">used</text></g>
    <g class="node node--call"><rect x="240" y="20" width="131" height="40" rx="8" /><text x="305" y="40">unused</text></g>
    <g class="node node--muted"><rect x="480" y="20" width="130" height="40" rx="8" /><text x="545" y="40">freed</text></g>
    <g class="node node--ok"><rect x="1" y="130" width="130" height="40" rx="8" /><text x="66" y="150">negative</text></g>
    <g class="node node--call"><rect x="240" y="130" width="131" height="40" rx="8" /><text x="305" y="150">neg. unused</text></g>
    <g class="node node--muted"><rect x="480" y="130" width="130" height="40" rx="8" /><text x="545" y="150">freed</text></g>
  </svg>
  <figcaption>Top row: a dentry for an existing name. Bottom row: the same life for a name that does not exist</figcaption>
</figure>

| State | Count | `d_inode` | Meaning |
|---|---|---|---|
| **used** | above 0 | set | some open file, cwd or walk holds it; it can't be freed |
| **unused** | 0 | set | nobody holds it, but it stays cached with its inode, on the LRU list; a later lookup finds it |
| **negative** | any | `NULL` | the name does *not* exist (or was just deleted); cached so the next lookup of it fails fast |

When the last user calls `dput()` (`fs/dcache.c`), `retain_dentry()` decides what happens: keep it as an unused dentry on `d_sb->s_dentry_lru`, or free it. Unused dentries are the cache. Under memory pressure the shrinker walks the LRU and frees the old ones, `prune_dcache_sb()`. A dentry that was used recently has `DCACHE_REFERENCED` set and gets a second chance.

> **Note:** a dentry that is in use keeps its parents alive too, so a deep open file pins every directory above it.

Negative dentries are the surprise. Looking up `/etc/nothere` finds nothing, but the *fact* is cached: the second lookup never reaches the disk. Deleting a file with `unlink()` turns its dentry negative in `d_delete()` if nobody else holds it, for the same reason. The sysctl `fs.dentry-negative` changes that policy.

## dentry_operations

Most filesystems need nothing special and set no `d_op`. A filesystem that does can supply a `struct dentry_operations` (`include/linux/dcache.h`). The main callbacks:

| Callback | When it runs | Used by |
|---|---|---|
| `d_revalidate()` | a cached dentry is about to be used; return 1 if still valid, 0 to drop it | network filesystems: the server may have changed it |
| `d_hash()` | to hash a name | case-insensitive names (FAT, ext4 casefold) |
| `d_compare()` | to compare two names with equal hash | case-insensitive names |
| `d_delete()` | on the last `dput()`: should this dentry be dropped instead of cached? | filesystems with no backing store |
| `d_release()` | the dentry is being freed | free `d_fsdata` |
| `d_iput()` | the dentry loses its inode | replace the default `iput()` |

The book lists the same set. What is new: `d_revalidate()` now gets the parent inode and the name too, and there are extra hooks like `d_automount()` (mount on first visit, for NFS referrals) and `d_dname()` (build a name for dentries that have no path, such as pipes). A filesystem that sets `d_revalidate`, `d_hash` or `d_compare` pays for it: the lookup code checks the `DCACHE_OP_*` flags and takes a slower route for those dentries.

## Try it

Counters for the whole system. The fields are `nr_dentry`, `nr_unused`, `age_limit`, `want_pages`, `nr_negative` and one reserved:

```
$ cat /proc/sys/fs/dentry-state
184220	92301	45	0	3310	0
```

Make a negative dentry: the first `stat` goes to the filesystem, the second is answered from the cache.

```
$ stat /nonexistent
stat: cannot statx '/nonexistent': No such file or directory
$ stat /nonexistent
stat: cannot statx '/nonexistent': No such file or directory
```

The dentry slab cache shows how many objects exist and how big each is:

```
$ sudo grep '^dentry ' /proc/slabinfo
dentry            184640 191520    192   42    2 : tunables    0    0    0 : slabdata   4560   4560      0
```

Count dentry allocations in your lab VM or on a machine with bpftrace:

```
$ sudo bpftrace -e 'kprobe:d_alloc { @ = count(); } interval:s:5 { exit(); }'
Attaching 2 probes...
@: 1423
```

> **Key idea:** a dentry is a cached, in-memory path component that links a name to an inode (or to "does not exist"). Unused and negative dentries stay on an LRU list on purpose, because they turn repeated lookups into hash table hits.
