---
title: "Latency & caching"
order: 3
level: file-systems
summary: "File system latency, the page cache, sequential and random access, read-ahead, write-back, synchronous writes and direct I/O."
topics: ["read-ahead", "write-back", "fsync", "O_DIRECT"]
takeaways:
  - "File system latency is the main metric because threads block on it; background flushing and read-ahead block nobody."
  - "The page cache grows until little memory looks free; that is normal, so read `available` in `free`."
  - "A buffered `write` only dirties the cache; the flusher writes later, so unsynced data is lost on a crash."
  - "`fsync` at checkpoints beats `O_SYNC` on every write because many writes share one flush."
  - "`O_DIRECT` skips the page cache but not the disk's write cache, so add `O_DSYNC` or `fdatasync` when data must survive."
---

## File system latency

**File system latency** is the time from a logical request (a `read`, an `open`, an `fsync`) to its completion. It includes time in the file system code, in the block layer, and waiting for the disk.

It is the main file system metric because applications usually **block** on it: a thread that calls `read` waits, and that wait lands directly in the application's response time.

Some I/O does not hurt anyone:

| Case | Why nobody waits |
|---|---|
| background flushing of written data | the application's `write` already returned |
| prefetch (read-ahead) | it happens before anyone asks for the data |
| non-blocking or asynchronous I/O | the thread keeps working (see [Logical vs physical]({{ site.baseurl }}{% link _perf/08-04-logical-vs-physical.md %})) |
| I/O from a helper thread | only that thread waits |

That is why disk statistics mislead: a burst of slow writes during a flush looks alarming in `iostat`, yet no request waited on it. To tell the cases apart, trace the file system I/O together with the **user stack** that issued it.

## Caching

Linux uses free RAM as a file cache (the **page cache**). Reads served from it are fast, and the cache grows until almost no memory looks "free".

That is normal. Unused memory is wasted memory: when applications need more, the kernel drops clean cached pages and hands the memory over. Look at `available` in `free`, not at `free`.

| Cache | Holds |
|---|---|
| page cache | file contents |
| dentry cache | path name lookups |
| inode cache | file metadata |
| buffer cache | block device blocks, stored inside the page cache on Linux |
| ZFS ARC, L2ARC | ZFS's own RAM and flash caches |

Each one is described in [The I/O stack]({{ site.baseurl }}{% link _perf/08-05-io-stack.md %}).

## Sequential and random

A series of I/O to a file is **sequential** when each one starts where the last one ended, and **random** when the offsets jump around.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 170" role="img" aria-label="A file drawn as eight blocks, twice. In the sequential case the reads, numbered 1 to 5, go through blocks 0 to 4 in order. In the random case the reads hit blocks 6, 1, 4, 0 and 7, jumping back and forth.">
    <text class="band-label" x="0" y="24">sequential</text>
    <g class="node node--ok"><rect x="140" y="6" width="64" height="36" rx="6" /><text x="172" y="24">1</text></g>
    <g class="node node--ok"><rect x="210" y="6" width="64" height="36" rx="6" /><text x="242" y="24">2</text></g>
    <g class="node node--ok"><rect x="280" y="6" width="64" height="36" rx="6" /><text x="312" y="24">3</text></g>
    <g class="node node--ok"><rect x="350" y="6" width="64" height="36" rx="6" /><text x="382" y="24">4</text></g>
    <g class="node node--ok"><rect x="420" y="6" width="64" height="36" rx="6" /><text x="452" y="24">5</text></g>
    <g class="node node--muted"><rect x="490" y="6" width="64" height="36" rx="6" /></g>
    <g class="node node--muted"><rect x="560" y="6" width="64" height="36" rx="6" /></g>
    <g class="node node--muted"><rect x="630" y="6" width="64" height="36" rx="6" /></g>
    <text class="band-label" x="0" y="104">random</text>
    <g class="node node--call"><rect x="140" y="86" width="64" height="36" rx="6" /><text x="172" y="104">4</text></g>
    <g class="node node--call"><rect x="210" y="86" width="64" height="36" rx="6" /><text x="242" y="104">2</text></g>
    <g class="node node--muted"><rect x="280" y="86" width="64" height="36" rx="6" /></g>
    <g class="node node--muted"><rect x="350" y="86" width="64" height="36" rx="6" /></g>
    <g class="node node--call"><rect x="420" y="86" width="64" height="36" rx="6" /><text x="452" y="104">3</text></g>
    <g class="node node--muted"><rect x="490" y="86" width="64" height="36" rx="6" /></g>
    <g class="node node--call"><rect x="560" y="86" width="64" height="36" rx="6" /><text x="592" y="104">1</text></g>
    <g class="node node--call"><rect x="630" y="86" width="64" height="36" rx="6" /><text x="662" y="104">5</text></g>
    <text class="edge-label" x="417" y="160">file offset →   (numbers show the order of the reads)</text>
  </svg>
  <figcaption>Sequential I/O walks through the file; random I/O jumps</figcaption>
</figure>

Random I/O hurts most on spinning disks, where every jump is a seek. File systems try to store each file **contiguously** so that sequential logical I/O stays sequential on disk. When they fail, the file is **fragmented** and sequential reads turn into random disk I/O. On flash this matters much less.

## Prefetch and read-ahead

Reading a big file once from start to end (a backup, a log scan) would miss the cache on every read. **Prefetch** fixes that: the file system notices sequential access and reads ahead of the application, so its next reads hit the cache. Linux calls this **read-ahead**.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 206" role="img" aria-label="The application reads block 1 and then block 2, which are fetched from disk into the cache on demand. The file system sees a sequential pattern and reads blocks 3, 4 and 5 from disk into the cache before the application asks for them, so the next reads are cache hits.">
    <defs><marker id="fsra-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 68V42" marker-end="url(#fsra-head)" />
    <path class="edge" d="M242 68V42" marker-end="url(#fsra-head)" />
    <path class="edge" d="M172 158V108" marker-end="url(#fsra-head)" />
    <path class="edge" d="M242 158V108" marker-end="url(#fsra-head)" />
    <path class="edge" d="M312 158V108" marker-end="url(#fsra-head)" />
    <path class="edge" d="M382 158V108" marker-end="url(#fsra-head)" />
    <path class="edge" d="M452 158V108" marker-end="url(#fsra-head)" />
    <text class="edge-label" x="90" y="138">on demand</text>
    <text class="edge-label" x="530" y="138">read ahead</text>
    <text class="band-label" x="0" y="88">cache</text>
    <g class="node node--proc"><rect x="140" y="4" width="134" height="36" rx="8" /><text x="207" y="22">app</text></g>
    <g class="node node--proc"><rect x="140" y="70" width="64" height="36" rx="6" /><text x="172" y="88">1</text></g>
    <g class="node node--proc"><rect x="210" y="70" width="64" height="36" rx="6" /><text x="242" y="88">2</text></g>
    <g class="node node--ok"><rect x="280" y="70" width="64" height="36" rx="6" /><text x="312" y="88">3</text></g>
    <g class="node node--ok"><rect x="350" y="70" width="64" height="36" rx="6" /><text x="382" y="88">4</text></g>
    <g class="node node--ok"><rect x="420" y="70" width="64" height="36" rx="6" /><text x="452" y="88">5</text></g>
    <g class="node node--muted"><rect x="140" y="160" width="344" height="40" rx="8" /><text x="312" y="180">disk</text></g>
  </svg>
  <figcaption>Reads 1 and 2 look sequential, so blocks 3 to 5 are fetched early</figcaption>
</figure>

| Item | Linux detail |
|---|---|
| automatic read-ahead | adaptive: the window grows while access stays sequential, up to the device limit |
| device limit | `/sys/block/DEV/queue/read_ahead_kb`, usually 128 KB (`blockdev --getra` shows it in 512-byte sectors) |
| explicit | `readahead(2)` or `posix_fadvise(..., POSIX_FADV_WILLNEED)` to warm the cache on purpose |

When it guesses wrong, read-ahead costs disk bandwidth and pushes useful pages out of the cache. Random workloads on databases are the classic case, which is why some tune it down.

## Write-back caching

By default a `write` only copies data into the page cache, marks the pages **dirty** and returns. Kernel threads write them to disk later (**flushing**).

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 88" role="img" aria-label="The application calls write. The data is copied into the page cache and the call returns right away. Seconds later a kernel flusher thread writes the dirty pages to disk.">
    <defs><marker id="fswb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 34H268" marker-end="url(#fswb-head)" />
    <path class="edge" d="M268 54H150" marker-end="url(#fswb-head)" />
    <path class="edge" d="M472 44H588" marker-end="url(#fswb-head)" />
    <text class="edge-label" x="209" y="24">write</text>
    <text class="edge-label" x="209" y="76">returns at once</text>
    <text class="edge-label" x="530" y="34">later</text>
    <text class="edge-label" x="530" y="74">flusher</text>
    <g class="node node--proc"><rect x="1" y="22" width="148" height="44" rx="8" /><text x="75" y="44">application</text></g>
    <g class="node node--ok"><rect x="270" y="22" width="200" height="44" rx="8" /><text x="370" y="44">dirty pages</text></g>
    <g class="node node--muted"><rect x="590" y="22" width="128" height="44" rx="8" /><text x="654" y="44">disk</text></g>
  </svg>
  <figcaption>The write is fast because the slow part happens after it returned</figcaption>
</figure>

| Flush trigger | Default |
|---|---|
| dirty data older than `vm.dirty_expire_centisecs` | 30 s (flusher wakes every `vm.dirty_writeback_centisecs`, 5 s) |
| dirty data above `vm.dirty_background_ratio` | 10% of available memory: background flushing starts |
| dirty data above `vm.dirty_ratio` | 20%: writing processes are throttled until it drops |
| `sync`, `fsync`, `fdatasync`, `msync` | right away, for what they cover |
| memory pressure | reclaim writes dirty pages out to free them |

The cost is safety: dirty data still in RAM is lost on a crash or power cut. See how much is waiting with `grep -E '^(Dirty|Writeback):' /proc/meminfo`.

## Synchronous writes

A **synchronous write** returns only once the data (and the metadata needed to find it) is on stable storage. It costs a full device round trip, sometimes several. Databases use them for their logs, where losing a committed transaction is not acceptable.

| Mechanism | What it guarantees |
|---|---|
| `open(..., O_SYNC)` | every `write` waits for data **and** all metadata, timestamps included |
| `open(..., O_DSYNC)` | every `write` waits for data and only the metadata needed to read it back |
| `fsync(fd)` | flushes all earlier writes to that file, with metadata |
| `fdatasync(fd)` | like `fsync`, without metadata that isn't needed (e.g. modification time) |
| `sync`, `syncfs(fd)` | flush everything, or one whole file system |
| `pwritev2(..., RWF_DSYNC)` | a single write with `O_DSYNC` behavior |

`fsync` at checkpoints is usually faster than `O_SYNC` on every write: many writes are grouped into one flush, and a block rewritten several times reaches the disk once.

> **Note:** the book says `O_DSYNC` and `O_RSYNC` are mapped to `O_SYNC`. That was true before Linux 2.6.33. Since then `O_DSYNC` and `O_SYNC` are separate, and only `O_RSYNC` is still defined as `O_SYNC`.

On NFS, `close` also flushes the file's dirty data. That is why unpacking an archive of thousands of small files over NFS pauses so much.

## Raw and direct I/O

| Type | What it skips | Notes |
|---|---|---|
| **raw I/O** | the whole file system: the application reads and writes a block device such as `/dev/nvme0n1` directly | some databases manage their own storage this way; normal file tools (backup, `ls`, `du`) can't see the data. The old `/dev/raw` driver was removed in Linux 5.14; open the block device with `O_DIRECT` instead |
| **direct I/O** | the page cache: `open(..., O_DIRECT)` on a normal file | the file system still maps offsets to blocks. Buffers, offsets and sizes must be aligned, usually to 512 bytes or 4 KB (`statx` reports it as `STATX_DIOALIGN` since 6.1), or the call fails with `EINVAL`. No caching, no write buffering, usually no read-ahead |

Databases that keep their own cache use direct I/O so data isn't cached twice.

> **Note:** `O_DIRECT` skips the page cache, not the disk's own write cache. It does not make a write durable: combine it with `O_DSYNC` or `fdatasync` when it must survive a power cut.

> **Key idea:** reads are fast when the cache or read-ahead already has the data; writes are fast because write-back delays them. Synchronous and direct I/O give up those tricks, so they pay the full device latency.
