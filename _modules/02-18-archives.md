---
title: "Archives"
order: 18
level: shell-basics
summary: "Bundle files with tar and compress them with gzip, xz or bzip2."
topics: ["tar", "gzip", ".tar.gz", "zcat"]
takeaways:
  - "`tar` bundles many files into one archive and `gzip` compresses one file; a `.tar.gz` is both, in that order."
  - "`tar cvf` creates, `tvf` lists, `xvf` extracts, and `z` adds gzip."
  - "List an archive with `t` first, and extract into an empty directory if its files do not share one top directory."
  - "To unpack, work right to left in the name: `.gz` first, then `.tar`, or let `tar zxvf` do both."
  - "`xz` and `bzip2` are slower but a bit smaller, and `.zip` is compatible with Windows."
---

## Two jobs, two tools

`tar` **bundles** many files into one archive. `gzip` **compresses** one file. A `.tar.gz` is both, done in that order:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 130" role="img" aria-label="Files go through tar to become archive.tar, which goes through gzip to become archive.tar.gz. Unpacking goes the other way: gunzip, then tar x.">
    <defs><marker id="tar-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M112 30H228" marker-end="url(#tar-head)" />
    <path class="edge" d="M392 30H508" marker-end="url(#tar-head)" />
    <path class="edge" d="M508 100H392" marker-end="url(#tar-head)" />
    <path class="edge" d="M228 100H112" marker-end="url(#tar-head)" />
    <text class="edge-label" x="170" y="22">tar cvf</text>
    <text class="edge-label" x="450" y="22">gzip</text>
    <text class="edge-label" x="450" y="92">gunzip</text>
    <text class="edge-label" x="170" y="92">tar xvf</text>
    <g class="node node--proc"><rect x="1" y="10" width="110" height="40" rx="8" /><text x="56" y="30">files</text></g>
    <g class="node node--muted"><rect x="230" y="10" width="160" height="40" rx="8" /><text x="310" y="30">archive.tar</text></g>
    <g class="node node--call"><rect x="510" y="10" width="188" height="40" rx="8" /><text x="604" y="30">archive.tar.gz</text></g>
    <g class="node node--call"><rect x="510" y="80" width="188" height="40" rx="8" /><text x="604" y="100">archive.tar.gz</text></g>
    <g class="node node--muted"><rect x="230" y="80" width="160" height="40" rx="8" /><text x="310" y="100">archive.tar</text></g>
    <g class="node node--proc"><rect x="1" y="80" width="110" height="40" rx="8" /><text x="56" y="100">files</text></g>
  </svg>
  <figcaption>Pack left to right, unpack right to left</figcaption>
</figure>

## tar

```
$ tar cvf archive.tar file1 file2    # create
$ tar tvf archive.tar                # list contents
$ tar xvf archive.tar                # extract
```

| Flag | Meaning |
|---|---|
| `c` | create an archive |
| `x` | extract |
| `t` | list the contents (table of contents) and check the archive |
| `v` | verbose: print file names (`vv` for more detail) |
| `f file` | the archive file. Always needed; `-` means stdin or stdout |
| `z` | run it through gzip as well |
| `p` | keep the exact permissions from the archive (default for root) |

> **Note:** always list an archive with `t` before extracting. If its files don't all sit in one top directory, extract into a new empty directory, or you will spill files everywhere.

`tar` doesn't delete the archive after extracting. When extracting as root, let it finish: it sets permissions only at the end.

## .tar.gz shortcuts

| Command | Does |
|---|---|
| `gunzip file.tar.gz` then `tar xvf file.tar` | two steps, easy to follow |
| <code>zcat file.tar.gz &#124; tar xvf -</code> | one pipeline, no temporary file |
| `tar zxvf file.tar.gz` | tar calls gzip for you |
| `tar zcvf file.tar.gz dir` | create a compressed archive |

`.tgz` is the same as `.tar.gz`.

## Other formats

| Extension | Compress / decompress |
|---|---|
| `.gz` | `gzip` / `gunzip` |
| `.xz` | `xz` / `unxz`: slower, a bit smaller |
| `.bz2` | `bzip2` / `bunzip2`: slower, a bit smaller |
| `.zip` | `zip` / `unzip`: compatible with Windows |
| `.Z` | old `compress` format: `gunzip` can still open it |

> **Key idea:** `tar` bundles, `gzip` compresses. To unpack, work from the right of the file name to the left: `.gz` first, then `.tar`.
