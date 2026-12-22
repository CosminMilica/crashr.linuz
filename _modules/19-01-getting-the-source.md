---
title: "Getting the source"
order: 1
level: kernel-source
summary: "Where the kernel source lives, how releases are cut, and how to fetch it with git, a tarball or a patch."
topics: ["git clone", "kernel.org", "stable", "patches"]
takeaways:
  - "Use mainline to develop or debug, the latest stable tree to run a kernel, and linux-next to see what the next merge window brings."
  - "A release cycle is a two-week merge window ending at `-rc1`, then weekly `-rc`s until the release, usually after `-rc7` or `-rc8`."
  - "`git clone --depth 1` gives a few hundred MB, enough to build and boot, but `git log`, `blame` and `bisect` see one commit."
  - "Stable patches are not cumulative: `patch-7.3.10.xz` applies to 7.3, so from 7.3.9 use `incr/patch-7.3.9-10.xz`."
  - "Build as a normal user in your home directory; root is only for installing, and `/usr/src` holds packaged headers."
---

## Where the source lives

Everything starts at **kernel.org**. It serves the kernel in two forms: git repositories on `git.kernel.org`, and release tarballs plus patches on `cdn.kernel.org`. There are a few trees worth knowing:

| Tree | Repository | What it holds |
|---|---|---|
| **mainline** | `torvalds/linux.git` | Linus Torvalds' tree: where the next release is made |
| **stable** | `stable/linux.git` | mainline plus one branch per stable or longterm release (`linux-7.3.y`, `linux-6.12.y`, ...) |
| **linux-next** | `next/linux-next.git` | a daily merge of the subsystem trees: what will go into the *next* merge window |

Unless you have a reason to stay on an older version, work on the newest code. To develop or debug the kernel, use mainline. To run a kernel day to day, use the latest stable one.

## How a release is made

The book still talks about 2.6 kernels. Since then the numbering lost its meaning: there are no odd and even "development" series anymore, and the first number only goes up when the second one gets big (4.20 was followed by 5.0). Every release follows the same time-based cycle:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="After release v7.3, a merge window of about two weeks opens, then weekly release candidates rc1 to rc7, then release v7.4 and the 7.5 merge window. In parallel, the stable team publishes 7.3.1 to 7.3.10 from v7.3, and 7.4.1 and later from v7.4.">
    <defs><marker id="src-rel-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M81 40H108" marker-end="url(#src-rel-head)" />
    <path class="edge" d="M260 40H288" marker-end="url(#src-rel-head)" />
    <path class="edge" d="M420 40H448" marker-end="url(#src-rel-head)" />
    <path class="edge" d="M530 40H558" marker-end="url(#src-rel-head)" />
    <path class="edge" d="M41 60V135H88" marker-end="url(#src-rel-head)" />
    <path class="edge" d="M490 60V135H538" marker-end="url(#src-rel-head)" />
    <text class="edge-label" x="185" y="80">~2 weeks</text>
    <text class="edge-label" x="355" y="80">weekly, 6-10 weeks</text>
    <text class="edge-label" x="190" y="180">fixes only, stable team</text>
    <text class="edge-label" x="625" y="180">fixes only, stable team</text>
    <g class="node node--ok"><rect x="1" y="20" width="80" height="40" rx="8" /><text x="41" y="40">v7.3</text></g>
    <g class="node node--call"><rect x="110" y="20" width="150" height="40" rx="8" /><text x="185" y="40">merge window</text></g>
    <g class="node node--proc"><rect x="290" y="20" width="130" height="40" rx="8" /><text x="355" y="40">rc1 … rc7</text></g>
    <g class="node node--ok"><rect x="450" y="20" width="80" height="40" rx="8" /><text x="490" y="40">v7.4</text></g>
    <g class="node node--muted"><rect x="560" y="20" width="178" height="40" rx="8" /><text x="649" y="40">7.5 merge window</text></g>
    <g class="node node--muted"><rect x="90" y="115" width="200" height="40" rx="8" /><text x="190" y="135">7.3.1 … 7.3.10</text></g>
    <g class="node node--muted"><rect x="540" y="115" width="170" height="40" rx="8" /><text x="625" y="135">7.4.1 …</text></g>
  </svg>
  <figcaption>A new release every two to three months; stable updates branch off each release</figcaption>
</figure>

| Phase | What happens |
|---|---|
| **merge window** | about two weeks in which maintainers send Linus the features they staged; it ends with `-rc1` |
| **release candidates** | `-rc2`, `-rc3`, ... about once a week; only fixes go in, until the release (usually after `-rc7` or `-rc8`) |
| **stable updates** | `7.4.1`, `7.4.2`, ...: fixes that are already in mainline, backported for a little more than one cycle |
| **longterm** | some releases are kept alive for years (6.6, 6.12, 6.18, ...); distributions build on them |

## With git

git is the normal way to get the kernel. A full clone has every commit since 2005 (several GB). A **shallow clone** with `--depth 1` gets only the latest snapshot (a few hundred MB) and is enough to read, build and boot:

```
$ git clone --depth 1 https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git ~/linux
$ cd ~/linux
$ git fetch --depth 1 origin && git reset --hard origin/master    # later: jump to the newest code
```

For a stable release, clone the stable tree and pick its branch:

```
$ git clone --depth 1 -b linux-7.3.y https://git.kernel.org/pub/scm/linux/kernel/git/stable/linux.git ~/linux-stable
```

What changed since the book: the URL uses `https://` (the old `git://` address still works), the repository is called `linux.git` (the `linux-2.6.git` name is gone), and `git pull` on a shallow clone is replaced by the `fetch` + `reset` above.

> **Note:** a shallow clone has no history, so `git log`, `git blame` and `git bisect` see only one commit. Clone without `--depth` when you need them.

## Tarballs

Each release is also on `https://cdn.kernel.org/pub/linux/kernel/v7.x/` as `linux-7.4.tar.xz` (the book's `.bz2` archives are gone; `.xz` is the standard now, `.gz` is still there). Unpack it as in [Unpacking source]({{ site.baseurl }}{% link _modules/16-02-unpacking-source.md %}):

```
$ tar xf linux-7.4.tar.xz
$ cd linux-7.4
```

Next to it sits `linux-7.4.tar.sign`: a GPG signature over the **uncompressed** tar, so you check it with `xz -cd linux-7.4.tar.xz | gpg --verify linux-7.4.tar.sign -`.

## Patches

Instead of a new tarball for every update, you can apply a patch, exactly like in [Patches]({{ site.baseurl }}{% link _modules/16-05-patches.md %}):

| File | Applies to | Gives you |
|---|---|---|
| `patch-7.4.xz` | 7.3 | 7.4 |
| `patch-7.3.10.xz` | 7.3 (not 7.3.9!) | 7.3.10 |
| `incr/patch-7.3.9-10.xz` | 7.3.9 | 7.3.10 |

```
$ cd linux-7.3
$ xzcat ../patch-7.4.xz | patch -p1
```

Stable patches are not cumulative over each other: to go from 7.3.9 to 7.3.10 you either revert `patch-7.3.9` (`patch -R -p1`) and apply `patch-7.3.10`, or use the `incr/` one. With git you skip all of this: `git fetch` does it.

Today individual changes travel as emails on mailing lists, archived on **lore.kernel.org**, and the `b4` tool downloads a whole series ready for `git am`. The last section of Part II covers that workflow.

## Where to keep it

Keep the tree in your home directory and build as your normal user. You need root only to install a kernel, never to edit or compile one. Don't use `/usr/src`: on today's distributions it holds packaged headers (`linux-headers-*`) that `/lib/modules/$(uname -r)/build` points to for building modules against the running kernel.

## Try it

See which versions are current right now (kernel.org publishes a plain-text summary):

```
$ curl -s https://www.kernel.org/finger_banner
The latest stable version of the Linux kernel is:             7.4
The latest mainline version of the Linux kernel is:           7.4
The latest stable 7.3 version of the Linux kernel is:         7.3.10
The latest longterm 6.18 version of the Linux kernel is:      6.18.70
The latest longterm 6.12 version of the Linux kernel is:      6.12.123
...
The latest linux-next version of the Linux kernel is:         next-20261221
```

Then compare with the kernel you run:

```
$ uname -r
6.8.0-90-generic
$ cat /proc/version
Linux version 6.8.0-90-generic (buildd@...) (x86_64-linux-gnu-gcc-13 ...) #91-Ubuntu SMP PREEMPT_DYNAMIC ...
```

A distribution kernel is a longterm or stable kernel plus the distribution's own patches, so its number rarely matches the newest release.

> **Key idea:** clone mainline with git (shallow if you just want to build), use the stable tree or a tarball for a fixed release, and remember the rhythm: a two-week merge window, weekly `-rc`s, a release every two to three months, and stable fixes on top.
