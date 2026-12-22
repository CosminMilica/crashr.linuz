---
title: "Tracing tools"
order: 9
level: file-systems
summary: "BPF tools for file systems: opensnoop, filetop, cachestat, ext4dist, ext4slower and bpftrace, plus ZFS tools and latency heat maps."
topics: ["opensnoop", "ext4slower", "cachestat", "bpftrace"]
takeaways:
  - "BPF tools summarize in the kernel, so they cost far less than `strace`; they need root."
  - "`opensnoop` finds what files a program opens, with `ERR 2` meaning not found; `filetop` ranks the busiest files."
  - "`cachestat` shows page cache hits, misses and dirtied pages; a persistently low ratio means the working set does not fit."
  - "`ext4dist` histograms show two humps (cache hits, disk reads), and `ext4slower` lists operations over a threshold."
  - "A syscall like `read` has only a descriptor number, so trace at the VFS or the file system to tell files from sockets."
---

## Where they attach

These tools come from **bcc** (and its faster `libbpf-tools` versions) and from **bpftrace**. They run small BPF programs in the kernel and summarize there, so they cost far less than `strace`. All need root.

| Distribution | Package | Names |
|---|---|---|
| Debian, Ubuntu | `bpfcc-tools`, `bpftrace` | `opensnoop-bpfcc`, `ext4slower-bpfcc`, ... |
| Fedora, RHEL | `bcc-tools`, `bpftrace` | `/usr/share/bcc/tools/opensnoop`, ... |

This module uses the short names. Each tool hooks a different layer of the [I/O stack]({{ site.baseurl }}{% link _perf/08-05-io-stack.md %}):

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 236" role="img" aria-label="opensnoop and statsnoop trace system calls. filetop and vfsstat trace the VFS. cachestat traces page cache functions. ext4dist and ext4slower trace the ext4 file system functions.">
    <defs><marker id="fstrace-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M260 26V40M260 86V100M260 146V160" />
    <path class="edge" d="M478 26H404" marker-end="url(#fstrace-head)" />
    <path class="edge" d="M478 84H404" marker-end="url(#fstrace-head)" />
    <path class="edge" d="M478 144H404" marker-end="url(#fstrace-head)" />
    <path class="edge" d="M478 204H404" marker-end="url(#fstrace-head)" />
    <g class="node node--call"><rect x="116" y="6" width="286" height="40" rx="8" /><text x="259" y="26">system calls</text></g>
    <g class="node node--call"><rect x="116" y="62" width="286" height="44" rx="8" /><text x="259" y="84">VFS</text></g>
    <g class="node node--ok"><rect x="116" y="122" width="286" height="44" rx="8" /><text x="259" y="144">page cache</text></g>
    <g class="node node--call"><rect x="116" y="182" width="286" height="44" rx="8" /><text x="259" y="204">ext4 / xfs / btrfs</text></g>
    <g class="node node--proc"><rect x="480" y="6" width="278" height="40" rx="8" /><text x="619" y="26">opensnoop statsnoop</text></g>
    <g class="node node--proc"><rect x="480" y="62" width="278" height="44" rx="8" /><text x="619" y="84">filetop vfsstat</text></g>
    <g class="node node--proc"><rect x="480" y="122" width="278" height="44" rx="8" /><text x="619" y="144">cachestat</text></g>
    <g class="node node--proc"><rect x="480" y="182" width="278" height="44" rx="8" /><text x="619" y="204">ext4dist ext4slower</text></g>
  </svg>
  <figcaption>The lower the hook, the closer the tool gets to real file system work</figcaption>
</figure>

## opensnoop

Traces file opens (the `open` and `openat` family) system-wide: which process opened what, and whether it worked. Opens are rare compared with reads, so the overhead is tiny.

```
# opensnoop -T
TIME(s)       PID     COMM             FD ERR PATH
0.000000000   1874    nginx            14   0 /var/www/static/app.css
0.000213000   1874    nginx            -1   2 /var/www/static/favicon.ico
0.412887000   3321    php-fpm8.3        9   0 /etc/php/8.3/fpm/conf.d/10-opcache.ini
0.412940000   3321    php-fpm8.3       -1   2 /var/www/app/vendor/autoload_custom.php
```

`ERR 2` is `ENOENT`, file not found. Use it to find where an application keeps its config, logs and data, to catch a program opening the same file thousands of times per second, or to spot missing files.

| Option | Effect |
|---|---|
| `-T` | timestamp column |
| `-x` | failed opens only |
| `-p PID` | one process |
| `-n NAME` | process names containing `NAME` |

## filetop

`top` for files: the most read and written files, refreshed every interval.

```
# filetop -C 5
Tracing... Output every 5 secs. Hit Ctrl-C to end

11:20:05 loadavg: 3.12 2.87 2.40 4/1290 88123

TID     COMM             READS  WRITES R_Kb    W_Kb    T FILE
2391    postgres         6114   0      48912   0       R 16412.1
2402    postgres         0      812    0       6496    R 000000010000000000000041
2387    postgres         402    0      3216    0       R 16398
```

`T` is the file type: `R` regular, `S` socket, `O` other. By default only regular files are shown, top 20, sorted by bytes read.

| Option | Effect |
|---|---|
| `-C` | don't clear the screen, so output stays in your scrollback |
| `-a` | all file types, sockets and devices included |
| `-s FIELD` | sort by `reads`, `writes`, `rbytes`, `wbytes` or `all` |
| `-r ROWS` | number of rows |
| `-p PID` | one process |

## cachestat

Page cache hits, misses and newly dirtied pages per interval:

```
# cachestat 1 3
    HITS   MISSES  DIRTIES HITRATIO   BUFFERS_MB  CACHED_MB
   48211      402     1310   99.17%          912      41449
   51006      388     1288   99.24%          912      41451
   12350     9214      980   57.27%          912      41530
```

The third second shows a cold read (a backup, a cache-unfriendly query): hit ratio drops and `CACHED_MB` grows. If the ratio stays low, the working set doesn't fit. Leave more memory to the page cache, or shrink the application's own cache.

> **Note:** `cachestat` guesses hits and misses from kprobes on internal page cache functions, which kernels rename (the move to folios broke it until bcc caught up). Check it against a known workload before trusting it. For one file, Linux 6.5 added a real `cachestat()` system call, and `fincore FILE` (util-linux) shows how much of a file is cached.

## ext4dist, xfsdist, btrfsdist

Histograms of file system operation latency, per operation type, measured at the file system itself:

```
# ext4dist 10 1
Tracing ext4 operation latency... Hit Ctrl-C to end.

operation = read
     usecs               : count     distribution
         0 -> 1          : 4120     |****************************************|
         2 -> 3          : 1802     |*****************                       |
         4 -> 7          : 611      |*****                                   |
         8 -> 15         : 92       |                                        |
        16 -> 31         : 14       |                                        |
        32 -> 63         : 210      |**                                      |
        64 -> 127        : 960      |*********                               |
       128 -> 255        : 433      |****                                    |
       256 -> 511        : 41       |                                        |

operation = fsync
     usecs               : count     distribution
       128 -> 255        : 88       |*********                               |
       256 -> 511        : 376      |****************************************|
       512 -> 1023       : 201      |*********************                   |
      1024 -> 2047       : 19       |**                                      |
```

Two modes in the reads: under 8 µs are page cache hits, 32 to 511 µs are NVMe reads. That is the classic **bimodal** file system latency.

Versions exist for `xfsdist`, `btrfsdist`, `nfsdist` and `zfsdist`; libbpf-tools has a single `fsdist -t ext4`. Options: `-m` for milliseconds, `-p PID` for one process.

These show latency that applications can feel, unlike disk latency tools. Start here before going down to the disks.

## ext4slower, xfsslower, btrfsslower

One line per operation slower than a threshold (default 10 ms):

```
# ext4slower 5
Tracing ext4 operations slower than 5 ms
TIME     COMM           PID    T BYTES   OFF_KB   LAT(ms) FILENAME
11:31:02 postgres       2402   S 0       0           7.84 000000010000000000000041
11:31:02 postgres       2391   R 8192    131072      5.12 16412.1
11:31:09 rsync          9921   W 131072  2048        6.33 backup-2026-12-21.tar
```

`T` is the operation: `R` read, `W` write, `O` open, `S` fsync. `ext4slower 0` prints every operation, which is a lot: use it for a few seconds only. `-p PID` limits it to one process, `-j` prints CSV. libbpf-tools calls it `fsslower -t ext4`.

## bpftrace

When the ready-made tools don't answer your question, write your own. Useful one-liners:

| One-liner | Shows |
|---|---|
| `bpftrace -e 't:syscalls:sys_enter_openat { printf("%s %s\n", comm, str(args.filename)); }'` | files opened, with process name |
| `bpftrace -e 't:syscalls:sys_enter_*read* { @[probe] = count(); }'` | read syscalls by variant |
| `bpftrace -e 't:syscalls:sys_enter_read { @ = hist(args.count); }'` | requested read sizes |
| `bpftrace -e 't:syscalls:sys_exit_read /args.ret < 0/ { @[- args.ret] = count(); }'` | read errors by error number |
| `bpftrace -e 'kprobe:vfs_* { @[func] = count(); }'` | VFS calls by type |
| `bpftrace -e 'tracepoint:ext4:* { @[probe] = count(); }'` | ext4 tracepoints firing |
| `bpftrace -e 'kprobe:ext4_file_read_iter { @[ustack, comm] = count(); }'` | which code paths read ext4 files |

Older bpftrace versions write `args->filename` instead of `args.filename`.

### Syscalls lack context

Tracing `openat` works well: its arguments include the path. Tracing `read` doesn't: it has only a file descriptor number, and the same call reads files, sockets, pipes and `/proc`. A count of `read` calls per process mixes all of them. Fixes:

- print PID and FD, then look them up in `/proc/PID/fd` or with [lsof]({{ site.baseurl }}{% link _modules/08-02-open-files.md %});
- trace at the VFS, where the kernel's `struct file` tells you the file system type;
- trace the file system's own functions, as `ext4dist` does.

### VFS latency by file system type

```
#!/usr/bin/env bpftrace
kprobe:vfs_read
{
    @start[tid] = nsecs;
    @fs[tid] = ((struct file *)arg0)->f_inode->i_sb->s_type->name;
}

kretprobe:vfs_read
/@start[tid]/
{
    @usecs[str(@fs[tid])] = hist((nsecs - @start[tid]) / 1000);
    delete(@start[tid]);
    delete(@fs[tid]);
}
```

It prints one histogram per type (`ext4`, `sockfs`, `proc`, `pipefs`, ...), so storage latency is no longer mixed with network reads. Add `ustack` to the key to see whether the reads happen inside application requests.

### File system internals

```
# bpftrace -l 'tracepoint:ext4:*' | wc -l
118
# bpftrace -l 'kprobe:ext4_*' | wc -l
579
```

Try tracepoints first: they are stable across kernel versions. Kprobes reach any function but can change or disappear with the next kernel. `bpftrace -lv` lists a tracepoint's arguments.

## Other tools

| Tool | What it shows |
|---|---|
| `syscount` | syscall counts, by type or process |
| `statsnoop` | `stat` calls with paths and results |
| `syncsnoop` | `sync` and `fsync` calls with timestamps |
| `filelife` | short-lived files and how long they lived |
| `fileslower` | slow reads and writes at the VFS, any file system |
| `vfsstat`, `vfscount` | VFS operation rates, all VFS calls counted |
| `dcstat`, `dcsnoop` | dentry cache hit ratio, and lookups |
| `mountsnoop` | mounts and unmounts |
| `readahead` | read-ahead pages, used and unused |
| `writeback.bt` | write-back events and their latency (bpftrace tools) |
| `df -h`, `df -i` | space and inode usage |
| `inotifywait` | file change events for chosen paths (inotify-tools) |

ZFS brings its own:

| Command | Shows |
|---|---|
| `zpool iostat -v 1` | operations and bandwidth per pool and per disk |
| `zpool iostat -l 1` | average latencies (`-w` for histograms) |
| `arcstat 1` | ARC and L2ARC size, hits and misses per interval |
| `arc_summary` | a full ARC report |

## Seeing the distribution

Plot operation rates over time, one line per type (reads, writes, others), to spot patterns.

For latency, a single number lies. File system latency usually has two humps:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 210" role="img" aria-label="A latency histogram on a logarithmic scale with two humps. The left hump, around 1 to 4 microseconds, is cache hits. The right hump, around 100 microseconds to 1 millisecond, is disk I/O. The average falls in the empty gap between them.">
    <path class="edge" d="M30 160H700" />
    <g class="node node--ok"><rect x="40" y="130" width="40" height="30" rx="3" /></g>
    <g class="node node--ok"><rect x="90" y="60" width="40" height="100" rx="3" /></g>
    <g class="node node--ok"><rect x="140" y="40" width="40" height="120" rx="3" /></g>
    <g class="node node--ok"><rect x="190" y="100" width="40" height="60" rx="3" /></g>
    <g class="node node--ok"><rect x="240" y="146" width="40" height="14" rx="3" /></g>
    <g class="node node--muted"><rect x="290" y="155" width="40" height="5" rx="2" /></g>
    <g class="node node--muted"><rect x="340" y="154" width="40" height="6" rx="2" /></g>
    <g class="node node--call"><rect x="390" y="130" width="40" height="30" rx="3" /></g>
    <g class="node node--call"><rect x="440" y="90" width="40" height="70" rx="3" /></g>
    <g class="node node--call"><rect x="490" y="80" width="40" height="80" rx="3" /></g>
    <g class="node node--call"><rect x="540" y="115" width="40" height="45" rx="3" /></g>
    <g class="node node--call"><rect x="590" y="145" width="40" height="15" rx="3" /></g>
    <path class="edge" d="M335 30V160" style="stroke-dasharray: 5 4" />
    <text class="edge-label" x="335" y="22">average</text>
    <text class="edge-label" x="160" y="30">cache hits</text>
    <text class="edge-label" x="490" y="68">disk I/O</text>
    <text class="edge-label" x="110" y="180">1 µs</text>
    <text class="edge-label" x="310" y="180">16 µs</text>
    <text class="edge-label" x="510" y="180">256 µs</text>
    <text class="edge-label" x="380" y="202">latency (log scale) →</text>
  </svg>
  <figcaption>The average lands where almost no request actually is</figcaption>
</figure>

A **latency heat map** shows the same thing over time: time on the x-axis, latency on the y-axis, color for how many operations fell in each cell. A change shows up as a band moving: add a flash cache, for example, and part of the disk "cloud" moves down into the gap between hits and misses.

> **Key idea:** `opensnoop` and `filetop` show which files are used, `cachestat` how well the cache works, and `ext4dist` and `ext4slower` the latency applications really feel. When they fall short, bpftrace reaches any layer.
