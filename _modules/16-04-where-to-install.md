---
title: "Where to install"
order: 4
level: building-software
summary: "When building your own copy is worth it, why /usr/local exists, and why you never install over packaged files."
topics: ["/usr/local", "--prefix", "/opt", "ldconfig"]
takeaways:
  - "Build yourself only when it is worth the upkeep: your builds never update themselves, so you rebuild for every security fix."
  - "The package manager owns `/usr`, and you own `/usr/local`; never install over packaged files."
  - "`dpkg -S file` or `rpm -qf file` tells you whether a file belongs to a package."
  - "Prefixes: `/usr/local` for a few packages, `/opt/name` for one directory per package, `$HOME/.local` for just you."
  - "After installing libraries in `/usr/local/lib`, run `sudo ldconfig`; Fedora also needs that directory in `/etc/ld.so.conf.d/`."
---

## Worth it or not

Knowing *how* to build is half the job; knowing *when* to bother is the other half. Before you build, check whether your distribution already has the package (`apt policy name`, `dnf info name`).

| Build it yourself | Leave it to the distribution |
|---|---|
| you need options or a version the distribution doesn't offer | it's a basic tool like `ls` or `cat` |
| you want full control over a server you care about | it talks to the network and needs every security fix |
| it's easy to back up and copy to similar machines | you don't have time to update it by hand |
| you learn how the package works | you won't really use it |

Your own builds never update themselves. Whenever a security fix comes out, you have to rebuild and reinstall yourself.

## Who owns what

The rule that keeps a system healthy: the package manager owns `/usr` (outside `/usr/local`), and you own `/usr/local`.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="The package manager, apt or dnf, installs into /usr/bin and /usr/lib. Your own make install goes into /usr/local or /opt. A dashed arrow from make install to /usr is marked never.">
    <defs><marker id="where-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M220 30H478" marker-end="url(#where-head)" />
    <path class="edge" d="M220 130H478" marker-end="url(#where-head)" />
    <path class="edge" d="M220 118L478 46" stroke-dasharray="6 5" marker-end="url(#where-head)" />
    <text class="edge-label" x="350" y="22">owns</text>
    <text class="edge-label" x="350" y="150">--prefix=/usr/local</text>
    <text class="edge-label" x="330" y="72">never</text>
    <g class="node node--proc"><rect x="10" y="10" width="210" height="40" rx="8" /><text x="115" y="30">apt / dnf</text></g>
    <g class="node node--proc"><rect x="10" y="110" width="210" height="40" rx="8" /><text x="115" y="130">make install</text></g>
    <g class="node node--muted"><rect x="480" y="10" width="270" height="40" rx="8" /><text x="615" y="30">/usr/bin, /usr/lib</text></g>
    <g class="node node--ok"><rect x="480" y="110" width="270" height="40" rx="8" /><text x="615" y="130">/usr/local, /opt</text></g>
  </svg>
  <figcaption>Two owners, two trees, no overlap</figcaption>
</figure>

Installing over packaged files (for example with `--prefix=/usr`) breaks both sides: the next package update silently overwrites your version, or your files break the packaged programs, and the package database no longer tells the truth. To check whether a file belongs to a package:

| Distribution | Command |
|---|---|
| Debian, Ubuntu | `dpkg -S /usr/bin/curl` |
| Fedora, RHEL | `rpm -qf /usr/bin/curl` |

> **Note:** even if the package isn't installed now, remember that you built it yourself. Installing the distribution's version later puts two copies on the system, and the one that runs depends on your `PATH`.

## Choosing a prefix

| Prefix | Good for |
|---|---|
| `/usr/local` (the default) | a few small packages. Distribution upgrades leave it alone, and `/usr/local/bin` comes before `/usr/bin` in the default [PATH]({{ site.baseurl }}{% link _modules/02-09-path.md %}) |
| `/opt/name` or `/usr/local/name-1.2` | one directory per package: easy to see, back up and delete, and you can keep several versions |
| `$HOME/.local` | software just for you, no root needed. Many distributions add `~/.local/bin` to your `PATH` if it exists |

With many packages, `/usr/local` turns into thousands of files and nobody remembers where they came from. Then switch to one directory per package, or build real packages (see [Autoconf]({{ site.baseurl }}{% link _modules/16-03-autoconf.md %})).

## Shared libraries in /usr/local

Programs find shared libraries through the dynamic linker's cache. After installing libraries into `/usr/local/lib`, refresh it:

```
$ sudo ldconfig
```

Debian and Ubuntu already list `/usr/local/lib` in `/etc/ld.so.conf.d/`. Fedora doesn't: add a file such as `/etc/ld.so.conf.d/local.conf` containing `/usr/local/lib`, then run `ldconfig`.

> **Key idea:** build your own copy only when it's worth the upkeep, install it under `/usr/local`, `/opt` or your home, and never over files the package manager owns.
