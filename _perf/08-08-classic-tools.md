---
title: "Classic tools"
order: 8
level: file-systems
summary: "Mounts, cache sizes and kernel caches with findmnt, free, vmstat, sar and slabtop; per-call latency with strace; file events with fatrace."
topics: ["free", "slabtop", "strace", "fatrace"]
takeaways:
  - "Classic tools read kernel counters; none measures file system latency cheaply, which needs tracing tools."
  - "In `free`, watch `available`, not `free`; `cache` includes reclaimable dentry and inode slabs."
  - "`findmnt` shows mount options that change performance: `relatime`, `noatime`, `sync`, `discard`, `data=`."
  - "`strace -ttT -y` times each syscall and names the file behind each descriptor, but slows a busy process many times over."
  - "`fatrace` shows which process touches which files, useful for workload characterization; filter it on a busy system."
---

## What each tool reads

The traditional tools read counters the kernel already keeps, or stop a process at each syscall. None of them measures file system latency cheaply; that needs the [tracing tools]({{ site.baseurl }}{% link _perf/08-09-tracing-tools.md %}).

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 206" role="img" aria-label="findmnt and mount read /proc/self/mountinfo. free, top and vmstat read /proc/meminfo. slabtop and sar -v read /proc/slabinfo and /proc/sys/fs. strace stops the process with ptrace on every system call. fatrace receives file events through the fanotify interface.">
    <defs><marker id="fsclassic-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="760" height="82" rx="10" />
    <rect class="band" x="0" y="104" width="760" height="102" rx="10" />
    <text class="band-label" x="12" y="14">Tools</text>
    <text class="band-label" x="12" y="118">Kernel</text>
    <path class="edge" d="M76 70V144" marker-end="url(#fsclassic-head)" />
    <path class="edge" d="M228 70V144" marker-end="url(#fsclassic-head)" />
    <path class="edge" d="M380 70V144" marker-end="url(#fsclassic-head)" />
    <path class="edge" d="M532 70V144" marker-end="url(#fsclassic-head)" />
    <path class="edge" d="M684 70V144" marker-end="url(#fsclassic-head)" />
    <g class="node node--proc"><rect x="6" y="30" width="140" height="40" rx="8" /><text x="76" y="50">findmnt</text></g>
    <g class="node node--proc"><rect x="158" y="30" width="140" height="40" rx="8" /><text x="228" y="50">free vmstat</text></g>
    <g class="node node--proc"><rect x="310" y="30" width="140" height="40" rx="8" /><text x="380" y="50">slabtop sar</text></g>
    <g class="node node--proc"><rect x="462" y="30" width="140" height="40" rx="8" /><text x="532" y="50">strace</text></g>
    <g class="node node--proc"><rect x="614" y="30" width="140" height="40" rx="8" /><text x="684" y="50">fatrace</text></g>
    <g class="node node--call"><rect x="6" y="146" width="140" height="44" rx="8" /><text x="76" y="168">mountinfo</text></g>
    <g class="node node--call"><rect x="158" y="146" width="140" height="44" rx="8" /><text x="228" y="168">meminfo</text></g>
    <g class="node node--call"><rect x="310" y="146" width="140" height="44" rx="8" /><text x="380" y="168">slabinfo</text></g>
    <g class="node node--call"><rect x="462" y="146" width="140" height="44" rx="8" /><text x="532" y="168">ptrace</text></g>
    <g class="node node--call"><rect x="614" y="146" width="140" height="44" rx="8" /><text x="684" y="168">fanotify</text></g>
  </svg>
  <figcaption>Three tools read /proc counters; strace and fatrace watch events as they happen</figcaption>
</figure>

## mount and findmnt

`mount` with no arguments lists every mounted file system and its options. `findmnt` does the same as a readable table and can filter:

```
$ findmnt -t ext4,xfs -o TARGET,SOURCE,FSTYPE,OPTIONS
TARGET SOURCE         FSTYPE OPTIONS
/      /dev/nvme0n1p2 ext4   rw,relatime,errors=remount-ro
/data  /dev/nvme1n1   xfs    rw,noatime,attr2,inode64,logbufs=8,logbsize=32k,noquota
```

Check the options that change performance: `relatime` or `noatime`, `sync`, `discard`, `data=` on ext4, `compress=` on Btrfs. See [Filesystems & mounts]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %}) for the basics.

## free and top

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:           64215       18734        3120          52       42361       45481
Swap:              0           0           0
$ free -mw
               total        used        free      shared     buffers       cache   available
Mem:           64215       18734        3120          52         912       41449       45481
Swap:              0           0           0
```

| Column | Meaning |
|---|---|
| `buffers` | buffer cache (block device pages) |
| `cache` | page cache plus reclaimable slab, such as the dentry and inode caches |
| `buff/cache` | the two together (without `-w`) |
| `available` | memory applications can still get without swapping: free plus what the kernel can reclaim quickly. **This** is the number to watch, not `free` |

`top` prints the same numbers in its header (`buff/cache`, `avail Mem`). All of them come from `/proc/meminfo`, in kilobytes. Two more lines there show write-back at work:

```
$ grep -E '^(Dirty|Writeback):' /proc/meminfo
Dirty:             48212 kB
Writeback:          1024 kB
```

## vmstat

```
$ vmstat 1
procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st
 2  0      0 3195100 933900 42377600   0    0   212   960 4120 7310  6  2 91  1  0
 1  0      0 3194880 933900 42377720   0    0     0  1184 3980 7012  5  2 92  1  0
```

`buff` and `cache` are the buffer and page cache sizes in KB; `bi` and `bo` are blocks read from and written to block devices per second (physical I/O). See [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}) for the other columns.

## sar

`sar` can report live and, with sysstat collecting, from the past:

```
$ sar -v 1 2
Linux 6.8.0-50-generic (db-01)   12/21/2026   _x86_64_   (16 CPU)

10:41:02    dentunusd   file-nr  inode-nr    pty-nr
10:41:03       412306     11872    388120         3
10:41:04       412311     11880    388124         3
```

| Option | Columns |
|---|---|
| `-v` | `dentunusd`: unused dentry cache entries; `file-nr`: open file handles; `inode-nr`: inodes in use; `pty-nr`: pseudo-terminals |
| `-r` | memory, including `kbbuffers`, `kbcached` and `kbdirty` |

## slabtop

The dentry and inode caches are kernel slab caches. `slabtop` shows their size, here sorted by cache size (`-s c`), once (`-o`):

```
# slabtop -o -s c
 Active / Total Objects (% used)    : 3184210 / 3302775 (96.4%)
 Active / Total Slabs (% used)      : 98410 / 98410 (100.0%)
 Active / Total Caches (% used)     : 118 / 171 (69.0%)
 Active / Total Size (% used)       : 1034512.40K / 1061873.25K (97.4%)
 Minimum / Average / Maximum Object : 0.01K / 0.32K / 16.00K

  OBJS ACTIVE  USE OBJ SIZE  SLABS OBJ/SLAB CACHE SIZE NAME
412452 409812  99%    1.17K  15276       27    488832K ext4_inode_cache
905352 899104  99%    0.19K  43112       21    172448K dentry
 84000  81233  96%    0.57K   3000       28     48000K radix_tree_node
 24300  23880  98%    0.59K    900       27     14400K inode_cache
 85800  60122  70%    0.10K   2200       39      8800K buffer_head
```

| Slab | Cache |
|---|---|
| `dentry` | dentry cache |
| `inode_cache` | generic VFS inodes (sockets, pipes, pseudo file systems) |
| `ext4_inode_cache`, `xfs_inode`, `btrfs_inode` | inodes of that file system |
| `buffer_head` | bookkeeping for buffer cache blocks |

> **Note:** the book says `/proc/slabinfo` needs `CONFIG_SLAB`. SLAB was removed in Linux 6.8; SLUB, now the only allocator, provides `/proc/slabinfo` too. SLUB merges caches with similar object sizes, so some names you expect may appear under another cache. Boot with `slab_nomerge` to keep them apart.

## strace

`strace` times each syscall. With `-y` it prints the path behind each file descriptor, so you can tell file reads from socket reads:

```
$ strace -ttT -y -e trace=pread64 -p 2314
10:52:07.118204 pread64(17</var/lib/app/index.db>, "\x00\x00\x02\x8f"..., 8192, 41295872) = 8192 <0.000011>
10:52:07.118391 pread64(17</var/lib/app/index.db>, "\x00\x00\x01\x3c"..., 8192, 9134080) = 8192 <0.000184>
10:52:07.118702 pread64(17</var/lib/app/index.db>, "\x00\x00\x02\x11"..., 8192, 73908224) = 8192 <0.004917>
```

`-tt` adds wall-clock timestamps, `-T` the time spent in each call. Here 11 µs is a cache hit, 184 µs and 4.9 ms are cache misses.

> **Note:** strace stops the process twice for every syscall. On a busy process this can slow it down many times over and inflates the very latency you are measuring. Use it briefly, filter with `-e`, and prefer `perf trace` or the BPF tools in production. The basics are in [Tracing calls]({{ site.baseurl }}{% link _modules/08-03-tracing.md %}).

## fatrace

`fatrace` reports file events system-wide through the kernel's **fanotify** interface: which process opened, read, wrote or closed which file.

```
# fatrace -t
11:02:13.441026 postgres(2211): W /var/lib/postgresql/16/main/pg_wal/000000010000000000000041
11:02:13.441310 logrotate(9120): O /var/log/nginx/access.log
11:02:13.441355 logrotate(9120): RC /var/log/nginx/access.log
```

| Letter | Event |
|---|---|
| `O`, `R`, `W`, `C` | open, read, write, close (combined, e.g. `RC`) |
| `+`, `D`, `<`, `>` | create, delete, move from, move to (newer versions and kernels) |

It is great for workload characterization: which files get touched, and is any of it unnecessary? On a busy system it prints tens of thousands of lines per second and costs real CPU; filter with `-f W` (writes only) or `-c` (current mount only), or use `opensnoop` instead.

## latencytop

LatencyTOP showed where processes waited, system-wide and per process ("Reading from file", "synchronous write", ...). It needs a kernel built with `CONFIG_LATENCYTOP` and the `kernel.latencytop` sysctl turned on, and the tool hasn't been maintained for many years. Use the BPF tools instead: `offcputime` for all waits, `ext4slower` and `ext4dist` for file system waits.

> **Key idea:** `free`, `vmstat`, `sar` and `slabtop` show how big the caches are, not how well they work. `strace` shows per-call latency but costs a lot; `fatrace` shows which files are touched.
