---
title: "Unpacking source"
order: 2
level: building-software
summary: "Check a source archive before extracting it, then find your way around the files inside."
topics: ["tar tf", "README", "INSTALL", "make clean"]
takeaways:
  - "List an archive first (`tar tf`) and check the paths before extracting."
  - "Loose files with no top directory would spill into your current one, so extract into a fresh directory."
  - "Absolute paths or `..` in an archive are a red flag; treat it as malicious and delete it."
  - "Read `README` and `INSTALL`, then spot the build system: `configure`, `CMakeLists.txt` or `meson.build`."
  - "Object files or binaries in the archive mean you should run `make clean` before building."
---

## Check before you extract

Source code usually comes as a `.tar.gz`, `.tar.xz` or `.tar.bz2` file. [Archives]({{ site.baseurl }}{% link _modules/02-18-archives.md %}) covers `tar` and compression. GNU `tar` spots the compression by itself when reading, so the same two commands work for all three:

```
$ tar tf package-1.23.tar.xz     # list
$ tar xf package-1.23.tar.xz     # extract
```

Always list first and look at the paths. A well-made archive keeps everything in one top directory:

```
package-1.23/configure
package-1.23/Makefile.in
package-1.23/README
package-1.23/src/main.c
```

What the listing tells you to do:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="List the archive with tar tf. If everything is under one top directory, extract it where you are. If the files are loose, create a new directory, change into it and extract there. If paths start with a slash or contain two dots, delete the archive.">
    <defs><marker id="unpack-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M200 100H270V30H478" marker-end="url(#unpack-head)" />
    <path class="edge" d="M200 100H478" marker-end="url(#unpack-head)" />
    <path class="edge" d="M270 100V170H478" marker-end="url(#unpack-head)" />
    <text class="edge-label" x="374" y="22">one top directory</text>
    <text class="edge-label" x="374" y="92">loose files</text>
    <text class="edge-label" x="374" y="162">/etc/... or ../</text>
    <g class="node node--proc"><rect x="10" y="80" width="190" height="40" rx="8" /><text x="105" y="100">tar tf archive</text></g>
    <g class="node node--ok"><rect x="480" y="10" width="270" height="40" rx="8" /><text x="615" y="30">extract here</text></g>
    <g class="node node--muted"><rect x="480" y="80" width="270" height="40" rx="8" /><text x="615" y="100">mkdir new; cd new</text></g>
    <g class="node node--call"><rect x="480" y="150" width="270" height="40" rx="8" /><text x="615" y="170">delete the archive</text></g>
  </svg>
  <figcaption>Thirty seconds of listing saves you a cleanup</figcaption>
</figure>

- **Loose files** (`Makefile`, `README`, `main.c` with no directory in front) would spill into your current directory. Make a new empty directory, `cd` into it and extract there.
- **Absolute paths** (`/etc/passwd`) or `..` in the paths are a red flag. Modern GNU `tar` strips the leading `/` and refuses `..` by default, so it won't overwrite system files, but nobody packs real source code this way. Treat the archive as malicious and delete it.

## Read first

Before building, open the documentation that ships with the package:

| File | What it holds |
|---|---|
| `README` | what the package is, how to use it, often build hints |
| `INSTALL` | how to build and install; note any special compiler options or settings |

## What else is inside

| You see | What it is |
|---|---|
| `configure`, `Makefile.in` | GNU autotools: configure writes the real `Makefile` from the template |
| `CMakeLists.txt`, `meson.build` | CMake or Meson build files |
| `Makefile` alone | very old or very simple package; you may need to edit it |
| `.c`, `.h` | C source and header files, anywhere in the tree |
| `.cc`, `.cpp`, `.cxx`, `.C` | C++ source files |
| `.o` files, binaries | should not be there; run `make clean` before building |

> **Note:** a source archive with object files or binaries in it was packed carelessly (or the author can't release some of the source). Unless the README says otherwise, run `make clean` first so everything is compiled fresh on your system.

> **Key idea:** list the archive before you extract it, extract into its own directory, and read `README` and `INSTALL` before you build.
