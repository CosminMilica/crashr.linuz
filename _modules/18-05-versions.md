---
title: "Versions"
order: 5
level: meet-the-kernel
summary: "Time-based releases, the merge window and -rc weeks, mainline, stable and longterm trees, and how to read uname -r."
topics: ["uname -r", "merge window", "stable", "longterm"]
takeaways:
  - "The even/odd rule is gone: the first number rises about every 20 releases and marks nothing special."
  - "In `uname -r`, `7.4.0` is mainline, `-rc3` a release candidate, `7.4.2` a stable update, and a suffix is the builder's tag."
  - "A release comes every 9 to 10 weeks: a two-week merge window, then weekly `-rc`s until the regressions are few."
  - "Stable gets only fixes already in mainline; longterm releases get them for years, and linux-next previews the next merge window."
  - "A distribution kernel number is only a starting point: RHEL 9 stays at 5.14 while backporting newer fixes."
---

## The book's scheme is gone

The book describes the old rule: in a version like 2.6.30, an **even** second number (2.4, 2.6) meant a stable series and an **odd** one (2.5) a development series. In 2004 the developers decided not to open a 2.7 series. Instead every 2.6.x release became a short development cycle of its own, and a fourth number (2.6.32.8) carried bug fixes.

That model stuck, and the numbers lost their meaning. In 2011, 2.6.39 was followed by 3.0, and the extra digit disappeared. Since then the first number is bumped when the second one gets large, about every 20 releases: 3.19 became 4.0, 4.20 became 5.0, 5.19 became 6.0, and 6.19 became 7.0. A new first number marks no special change.

> **Note:** `Documentation/process/2.Process.rst` says it directly: the kernel does not use semantic versioning, and the first number goes up "only if x is deemed large enough".

## Reading a version

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>  7  </code><small>major</small></span>
    <span class="part part--2"><code>  .0  </code><small>release</small></span>
    <span class="part part--3"><code>  .12   </code><small>stable update</small></span>
    <span class="part part--4"><code> -linuxkit</code><small>local version</small></span>
  </div>
  <figcaption>A real uname -r: the 12th stable update of the 7.0 release, built by a vendor that added its own suffix</figcaption>
</figure>

The top-level `Makefile` sets `VERSION`, `PATCHLEVEL`, `SUBLEVEL` and `EXTRAVERSION`; `scripts/setlocalversion` adds the rest. The whole string (at most 64 characters) is compiled into the kernel as `UTS_RELEASE`, which `uname -r` returns.

| `uname -r` | Means |
|---|---|
| `7.4.0` | the mainline release v7.4: the third number is `0` until a stable update |
| `7.5.0-rc3` | the third release candidate of 7.5 (`EXTRAVERSION = -rc3`) |
| `7.4.2` | the second stable update of 7.4 |
| `7.4.0-00123-gabcdef012345` | built from git, 123 commits after the v7.4 tag, at commit `abcdef012345` |
| `...-dirty` | built from a git tree with uncommitted changes |
| `...-something` | `CONFIG_LOCALVERSION` or a `localversion*` file: whatever the builder chose |

Distributions put their own build information in that last part:

| Pattern | Distribution | Reads as |
|---|---|---|
| `M.m.0-NN-generic` | Ubuntu | upstream `M.m`, Ubuntu's ABI number `NN`, the `generic` flavor |
| `M.m.s-NNN.fcNN.x86_64` | Fedora | upstream `M.m.s`, package release `NNN`, Fedora version, architecture |
| `5.14.0-NNN.el9.x86_64` | RHEL 9 | the version stays 5.14 for the whole life of RHEL 9, while thousands of newer fixes and features are backported into it |

> **Note:** a distribution kernel's number tells you its starting point, not what is inside. Two kernels that both say 5.14 can differ by years of backports. Check the distribution's changelog, not the number.

## One release cycle

Mainline releases are **time-based**: a new one every 9 to 10 weeks or so, whatever features happen to be ready.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 170" role="img" aria-label="Release v7.4 opens a two-week merge window for new features. It ends with 7.5-rc1, after which only fixes go in. Release candidates rc2 to rc7 or so follow once a week, then v7.5 is released. Meanwhile v7.4 gets stable updates 7.4.1, 7.4.2 and so on, and some releases are chosen as longterm kernels maintained for years.">
    <defs><marker id="versions-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M91 45H111" marker-end="url(#versions-head)" />
    <path class="edge" d="M263 45H283" marker-end="url(#versions-head)" />
    <path class="edge" d="M435 45H455" marker-end="url(#versions-head)" />
    <path class="edge" d="M607 45H627" marker-end="url(#versions-head)" />
    <path class="edge" d="M46 70V118" marker-end="url(#versions-head)" />
    <path class="edge" d="M261 140H457" marker-end="url(#versions-head)" />
    <text class="edge-label" x="359" y="132">some, chosen</text>
    <g class="node node--ok"><rect x="1" y="20" width="90" height="50" rx="8" /><text x="46" y="45">v7.4</text></g>
    <g class="node node--call"><rect x="113" y="20" width="150" height="50" rx="8" /><text x="188" y="37">merge window</text><text x="188" y="55">2 weeks</text></g>
    <g class="node node--call"><rect x="285" y="20" width="150" height="50" rx="8" /><text x="360" y="37">7.5-rc1</text><text x="360" y="55">fixes only</text></g>
    <g class="node node--call"><rect x="457" y="20" width="150" height="50" rx="8" /><text x="532" y="37">rc2 ... rc7</text><text x="532" y="55">one a week</text></g>
    <g class="node node--ok"><rect x="629" y="20" width="90" height="50" rx="8" /><text x="674" y="45">v7.5</text></g>
    <g class="node node--proc"><rect x="1" y="120" width="260" height="40" rx="8" /><text x="131" y="140">7.4.1, 7.4.2, ...</text></g>
    <g class="node node--muted"><rect x="459" y="120" width="260" height="40" rx="8" /><text x="589" y="140">longterm: years</text></g>
  </svg>
  <figcaption>Top: mainline, run by Linus Torvalds. Bottom: stable and longterm, run by the stable team; their fixes must reach mainline first</figcaption>
</figure>

| Phase | What happens |
|---|---|
| **merge window** (about 2 weeks) | subsystem maintainers send Linus the features they queued; nearly all new code for the release goes in now, up to about 1,000 changes a day |
| **-rc1** | the window closes; from now on, fixes only (a brand-new driver that touches nothing else may still slip in) |
| **-rc2 to -rc7 or -rc8** | one release candidate a week; regressions get fixed or the change that caused them is reverted |
| **release** | when the regression list is short enough, usually after rc7 or rc8; the next merge window opens at once |

A feature that misses the merge window waits for the next one. Nobody plans releases around features.

## Four kinds of tree

| Tree | Who | What it carries |
|---|---|---|
| **mainline** | Linus Torvalds | the next release: features in the merge window, then fixes |
| **stable** (`x.y.z`) | the stable team | fixes for the latest release, already merged in mainline, every week or two, until a little after the next release |
| **longterm** | the stable team and volunteers | a few releases (in practice about one a year) kept on stable updates for several years; the list is on kernel.org |
| **linux-next** | the linux-next maintainer (see `MAINTAINERS`) | a daily merge of all subsystem trees: a preview of the next merge window, where conflicts show up early |

The rules for stable (`Documentation/process/stable-kernel-rules.rst`) are strict: the fix must already be in mainline, be obviously correct and tested, be at most 100 lines with context, and fix a real bug that bothers people (or just add a device ID). No cleanups, no theoretical races.

### Which kernel should you run?

| You need | Run |
|---|---|
| support and certification | your distribution's kernel |
| the newest fixes on your own build | the latest stable release |
| a long-lived product | a longterm release |
| to test what's coming | mainline `-rc` or linux-next, in a lab VM |

### Versions in code

Code that must build on several kernels compares numbers with macros from the generated `include/generated/uapi/linux/version.h`:

```c
#include <linux/version.h>

/* KERNEL_VERSION(a, b, c) = (a << 16) + (b << 8) + c */
#if LINUX_VERSION_CODE >= KERNEL_VERSION(7, 0, 0)
	/* use the newer interface */
#endif
```

In-tree code never needs this: when an interface changes, the same commit updates every user in the tree.

## Try it

The release string and how it was built:

```
$ uname -r
7.0.12-linuxkit
$ cat /proc/version
Linux version 7.0.12-linuxkit (root@buildkitsandbox) (gcc (Alpine 15.2.0) 15.2.0, GNU ld (GNU Binutils) 2.45.1) #1 SMP PREEMPT Thu Aug 27 14:02:21 UTC 2026
```

Split it into its parts with the shell:

```
$ IFS=.- read -r major release update local <<< "$(uname -r)"; echo "$major | $release | $update | $local"
7 | 0 | 12 | linuxkit
```

> **Key idea:** there is no more even/odd rule. A new mainline release comes every 9 to 10 weeks (two-week merge window, then weekly -rc's); stable `x.y.z` updates and longterm releases carry fixes that are already in mainline; anything after the numbers is the builder's own tag.
