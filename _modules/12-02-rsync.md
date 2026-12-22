---
title: "rsync"
order: 2
level: file-sharing
summary: "Copy and synchronize directory trees: archive mode, the trailing slash rule, --delete, excludes and safeguards."
topics: ["rsync -a", "--delete", "--exclude", "-nv"]
takeaways:
  - "`rsync -a` copies whole trees with links, permissions and timestamps; both machines need `rsync`, and `-nv` is a dry run."
  - "A trailing slash on the source means contents: `dir` lands as `dest_dir/dir/a`, but `dir/` lands as `dest_dir/a`."
  - "`--delete` makes the destination an exact mirror; read the `deleting ...` lines of a `-nv` run first."
  - "Files with the same size and modification time are skipped, and changed ones send only the changed parts; `-c` compares checksums."
  - "`--exclude=name` matches anywhere, `--exclude=/src/name` only that path; `--bwlimit` caps the speed."
---

## Getting started

`rsync` copies files and keeps directories in sync, locally or between machines. For remote copies it runs over SSH, and **both machines need `rsync` installed**. The basic form looks like `scp`:

```
$ rsync file1 file2 host:              # to your home directory on host
$ rsync file1 user@host:docs/          # different username, other directory
```

If you see `rsync: command not found` followed by `connection unexpectedly closed`, the remote machine has no `rsync`, or it isn't in that user's `PATH`. Install it, or point to it with `--rsync-path=/path/to/rsync`.

Without options, `rsync` copies only files and says `skipping directory dir` for directories. For whole trees, use **archive mode**:

```
$ rsync -a dir host:dest_dir
```

`-a` copies recursively and keeps symbolic links, permissions and timestamps, plus owners and device files when the receiving side runs as root.

| Option | Effect |
|---|---|
| `-a` | archive: whole trees, with all attributes |
| `-n` | dry run: show what would happen, change nothing |
| `-v` | verbose: list the files (`-vv` for more) |
| `--stats` | summary at the end |
| `-z` | compress data on the wire |

When you aren't sure what a command will do, try it with `-nv` first:

```
$ rsync -nva dir host:dest_dir
sending incremental file list
dir/
dir/a
dir/b

sent 98 bytes  received 25 bytes  246.00 bytes/sec
total size is 2,048  speedup is 16.65 (DRY RUN)
```

## The trailing slash

The most important `rsync` rule: a `/` at the end of the **source** changes what gets copied.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="Without a trailing slash, rsync -a dir host:dest_dir creates dest_dir/dir containing a and b. With a trailing slash, rsync -a dir/ host:dest_dir puts a and b straight into dest_dir.">
    <path class="edge" d="M370 6V194" />
    <path class="edge" d="M180 70V96M180 130V143M130 143H230M130 143V156M230 143V156" />
    <path class="edge" d="M560 70V83M510 83H610M510 83V96M610 83V96" />
    <text class="edge-label" x="180" y="20">rsync -a dir host:dest_dir</text>
    <text class="edge-label" x="560" y="20">rsync -a dir/ host:dest_dir</text>
    <g class="node node--muted"><rect x="115" y="36" width="130" height="34" rx="8" /><text x="180" y="53">dest_dir</text></g>
    <g class="node node--call"><rect x="140" y="96" width="80" height="34" rx="8" /><text x="180" y="113">dir</text></g>
    <g class="node node--proc"><rect x="100" y="156" width="60" height="34" rx="8" /><text x="130" y="173">a</text></g>
    <g class="node node--proc"><rect x="200" y="156" width="60" height="34" rx="8" /><text x="230" y="173">b</text></g>
    <g class="node node--muted"><rect x="495" y="36" width="130" height="34" rx="8" /><text x="560" y="53">dest_dir</text></g>
    <g class="node node--proc"><rect x="480" y="96" width="60" height="34" rx="8" /><text x="510" y="113">a</text></g>
    <g class="node node--proc"><rect x="580" y="96" width="60" height="34" rx="8" /><text x="610" y="113">b</text></g>
  </svg>
  <figcaption>No slash copies the directory itself; a slash copies only what is inside it</figcaption>
</figure>

| Source | Means | Result on host |
|---|---|---|
| `dir` | "this directory" | `dest_dir/dir/a`, `dest_dir/dir/b` |
| `dir/` | "the contents of this directory", like `cp dir/* dest_dir` | `dest_dir/a`, `dest_dir/b` |

> **Note:** shells add a `/` when you complete a directory name with `Tab`. A stray slash is usually just a mess to tidy up, but together with `--delete` it can wipe out unrelated files in the destination.

## Exact copies with `--delete`

By default `rsync` never removes anything at the destination. Copy `d` (with `a` and `b`) to a host that already has `d/c`, and you end up with `a`, `b` and `c`. To make the destination an exact mirror, add `--delete`:

```
$ rsync -a --delete dir host:dest_dir
```

Now `d/c` is removed, because it isn't in the source. Always run it once with `-nv` and read the `deleting ...` lines before you do it for real.

## Excluding files

```
$ rsync -a --exclude=.git src host:            # every .git, at any depth
$ rsync -a --exclude=/src/.git src host:       # only this one
```

| Pattern | Matches |
|---|---|
| `--exclude=name` | any file or directory called `name`, anywhere |
| `--exclude=/src/name` | only that path; `/` is the top of the transfer, not the root directory |
| `--exclude=name/` | only directories called `name` |
| `--exclude=t*s` | globs match whole names: `this`, but not `ethers` |
| `--exclude-from=file` | read patterns from a file, one per line |
| `--include=pattern` | bring back something an exclude caught |

You can repeat `--exclude` as often as you like.

## What gets copied

To decide whether a file needs copying, `rsync` does a **quick check**: same size and same modification time means "already there". Run the same command twice and the second run copies nothing. When a file does differ, `rsync` sends only the changed parts of it over the network.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 110" role="img" aria-label="For each source file rsync asks whether the destination copy has the same size and modification time. If yes the file is skipped; if no it is transferred, sending only the changed parts.">
    <defs><marker id="rs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M122 55H168" marker-end="url(#rs-head)" />
    <path class="edge" d="M432 45L528 25" marker-end="url(#rs-head)" />
    <path class="edge" d="M432 65L528 85" marker-end="url(#rs-head)" />
    <text class="edge-label" x="475" y="24">yes</text>
    <text class="edge-label" x="475" y="98">no</text>
    <g class="node node--muted"><rect x="1" y="35" width="120" height="40" rx="8" /><text x="61" y="55">file</text></g>
    <g class="node node--proc"><rect x="170" y="35" width="260" height="40" rx="8" /><text x="300" y="55">same size and mtime?</text></g>
    <g class="node node--ok"><rect x="530" y="5" width="168" height="40" rx="8" /><text x="614" y="25">skip</text></g>
    <g class="node node--call"><rect x="530" y="65" width="168" height="40" rx="8" /><text x="614" y="85">send changes</text></g>
  </svg>
  <figcaption>With -c, rsync compares checksums instead of size and time</figcaption>
</figure>

| Option | Effect |
|---|---|
| `-c`, `--checksum` | compare file contents by checksum; slower, but catches files with equal size and time |
| `--ignore-existing` | never overwrite a file that already exists at the destination |
| `-b`, `--backup` | rename the old destination file to `file~` before replacing it |
| `--suffix=.old` | use `.old` instead of `~` for backups |
| `-u`, `--update` | don't overwrite destination files that are newer than the source |

## Speed and bandwidth

- **Compression** (`-az`) helps on slow or high-latency links. On a fast LAN it can slow you down, because compressing costs CPU time.
- **Bandwidth limit**: a big upload can fill your uplink and make everything else feel slow. Cap it with `--bwlimit`. The plain number is in KiB per second, and suffixes work too:

```
$ rsync -a --bwlimit=1000 dir host:dest_dir    # about 1 MB/s
$ rsync -a --bwlimit=5m dir host:dest_dir      # about 5 MB/s
```

## Other directions

Put the remote side first to copy **from** a remote machine. Leave out `host:` on both sides to sync two local directories, for example onto a backup disk:

```
$ rsync -a host:src_dir dest_dir               # remote to local
$ rsync -a --delete ~/docs/ /mnt/backup/docs   # local to local
```

The trailing slash rule applies to the source in every direction. `rsync` is a good base for backups and for pushing the same files to many machines; `rsync --help` and `rsync(1)` list the many other options.

> **Key idea:** `rsync -a` copies trees and later sends only what changed. Mind the trailing slash on the source, and dry-run with `-nv` before any `--delete`.
