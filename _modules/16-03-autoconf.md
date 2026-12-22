---
title: "Autoconf"
order: 3
level: building-software
summary: "Build a GNU autotools package: configure options, compiler flags, make targets, config.log and pkg-config."
topics: ["./configure", "make install", "config.log", "pkg-config"]
takeaways:
  - "`./configure` tests your system and fills `Makefile.in` templates into a real `Makefile`; `config.log` records every test."
  - "`--prefix=dir` chooses where to install (default `/usr/local`); building under `$HOME` is safe and easy to remove."
  - "Check before installing: `make check` runs the tests and `make -n install` shows the paths; `DESTDIR` stages elsewhere."
  - "Set `CPPFLAGS` for header directories, `LDFLAGS` for library directories, and `CC` for the compiler."
  - "When configure fails, search `config.log` backwards for the last `checking` line; `pkg-config` finds libraries."
---

## Templates and a script

C code is fairly portable, but compilers, libraries and header files differ from system to system, so one fixed `Makefile` can't fit them all. **GNU autoconf** solves this with templates. A package ships:

| File | Role |
|---|---|
| `Makefile.in`, `config.h.in` | templates with placeholders |
| `configure` | a shell script that tests your system and fills in the placeholders |

Running `./configure` prints a long list of `checking ...` lines and, if all goes well, writes the real files:

| configure writes | What it is |
|---|---|
| `Makefile` (often one per directory) | the build instructions for `make` |
| `config.h` | C definitions describing your system |
| `config.status` | a script that can re-create these files with the same settings |
| `config.log` | everything configure tried, for when it fails |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Makefile.in, a template, goes into ./configure, which checks your system and generates a Makefile. make reads the Makefile and compiles the programs, make install copies them, as root, into the default prefix /usr/local.">
    <defs><marker id="acf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="120" y="16">template</text>
    <text class="edge-label" x="380" y="16">checks your system</text>
    <text class="edge-label" x="640" y="16">generated</text>
    <path class="edge" d="M230 46H268" marker-end="url(#acf-head)" />
    <path class="edge" d="M490 46H528" marker-end="url(#acf-head)" />
    <path class="edge" d="M640 66V124" marker-end="url(#acf-head)" />
    <path class="edge" d="M530 146H492" marker-end="url(#acf-head)" />
    <path class="edge" d="M270 146H232" marker-end="url(#acf-head)" />
    <g class="node node--muted"><rect x="10" y="26" width="220" height="40" rx="8" /><text x="120" y="46">Makefile.in</text></g>
    <g class="node node--proc"><rect x="270" y="26" width="220" height="40" rx="8" /><text x="380" y="46">./configure</text></g>
    <g class="node node--muted"><rect x="530" y="26" width="220" height="40" rx="8" /><text x="640" y="46">Makefile</text></g>
    <g class="node node--proc"><rect x="530" y="126" width="220" height="40" rx="8" /><text x="640" y="146">make</text></g>
    <g class="node node--proc"><rect x="270" y="126" width="220" height="40" rx="8" /><text x="380" y="146">make install</text></g>
    <g class="node node--ok"><rect x="10" y="126" width="220" height="40" rx="8" /><text x="120" y="146">/usr/local</text></g>
    <text class="edge-label" x="640" y="190">compiles in the tree</text>
    <text class="edge-label" x="380" y="190">copies, usually as root</text>
    <text class="edge-label" x="120" y="190">default prefix</text>
  </svg>
  <figcaption>configure runs once, then make does the work</figcaption>
</figure>

A clean `configure` run doesn't guarantee that `make` succeeds, but it usually does. If either fails, see [Build errors]({{ site.baseurl }}{% link _modules/16-06-build-errors.md %}).

> **Note:** older guides mention a `config.cache` file. Modern autoconf only caches test results when you ask for it with `./configure -C`.

## Try it: coreutils in your home

GNU coreutils (`ls`, `cat` and friends) is a good first build. Installing it under your home directory can't harm the system. Download the latest `.tar.xz` from `https://ftp.gnu.org/gnu/coreutils/`, unpack it and `cd` into it:

```
$ ./configure --prefix=$HOME/mycoreutils
checking for a BSD-compatible install... /usr/bin/install -c
checking whether build environment is sane... yes
...
config.status: creating Makefile
config.status: creating po/Makefile
$ make -j"$(nproc)"
```

`-j` runs as many compile jobs in parallel as you have CPU cores. Then test before you install:

| Command | Why |
|---|---|
| `./src/ls -l` | try a freshly built program from the build tree |
| `make check` | run the package's own test suite (takes a while) |
| `make -n install` | dry run: print what install would do, without doing it |
| `make install` | install for real |

Check the dry run: every path should be under `~/mycoreutils`. Afterwards that directory holds `bin`, `share` and more. Because nothing else on the system refers to it, `rm -rf ~/mycoreutils` removes it all.

## Install as a package

`make install` scatters files that your package manager knows nothing about. You can wrap them in a real package instead:

| Tool | How |
|---|---|
| `checkinstall` (Debian, Ubuntu) | `sudo checkinstall make install` runs the install, records every file and builds a `.deb`; remove it later with `sudo dpkg -r name`. Old, but still packaged |
| `DESTDIR` | `make DESTDIR=$HOME/stage install` installs into `$HOME/stage/usr/local/...` instead of `/`. Packaging tools all build on this |
| `rpmbuild` (Fedora, RHEL) | `rpmdev-setuptree` creates `~/rpmbuild`, you write a `.spec` file, `rpmbuild -ba` builds the RPM. Follow a tutorial the first time |

## configure options

`--prefix` is the option you'll use most. Without it, everything goes under `/usr/local`: programs in `/usr/local/bin`, libraries in `/usr/local/lib`, and so on.

| Option | Effect |
|---|---|
| `--prefix=dir` | install everything under `dir` |
| `--bindir=dir` | programs go in `dir` |
| `--sbindir=dir` | system administration programs go in `dir` |
| `--libdir=dir` | libraries go in `dir` |
| `--disable-shared` | build static libraries only, no shared ones |
| `--enable-feature` / `--disable-feature` | turn optional parts on or off |
| `--with-package=dir` | where to find a library the package needs (syntax varies per package) |

`./configure --help | less` lists everything a package supports; the package-specific options are near the end.

You can also build outside the source tree. Make an empty directory and run `configure` from there:

```
$ mkdir build && cd build
$ ../configure --prefix=$HOME/mycoreutils
$ make
```

The generated files and compiled objects all land in `build`, and the source tree stays untouched. Use one build directory per set of options.

## Compiler flags

`configure` reads a few environment variables and passes them on to `make`:

| Variable | Holds | Example |
|---|---|---|
| `CPPFLAGS` | preprocessor flags: header directories, macros | `-I/opt/zlib/include`, `-DDEBUG` |
| `CFLAGS` | compiler flags | `-O2 -g` |
| `LDFLAGS` | linker flags: library directories | `-L/opt/zlib/lib` |
| `CC` | which C compiler to use | `clang` |

Put header directories in `CPPFLAGS`, not `CFLAGS`: configure often runs the preprocessor on its own. You can set a variable in front of the command or pass it as an argument. The second form is saved, so the settings come back when the build files are regenerated:

```
$ CPPFLAGS=-DDEBUG ./configure
$ ./configure CPPFLAGS=-DDEBUG
```

For a library in an unusual place, the linker needs to find it at build time, and the program needs to find it at run time:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>LDFLAGS="</code><small>&nbsp;</small></span>
    <span class="part part--1"><code>-L/opt/x/lib</code><small>find it when linking</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>-Wl,-rpath=/opt/x/lib</code><small>find it when running</small></span>
    <span class="part part--plain"><code>" </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>./configure</code><small>passes both to make</small></span>
  </div>
  <figcaption>-L alone builds a program that can't find its shared library later</figcaption>
</figure>

> **Note:** one typo is enough to break everything. `CPPFLAGS=I/opt/zlib/include` (missing the dash) makes the compiler treat the directory as a source file, and configure stops with `C compiler cannot create executables`.

## Useful make targets

An autotools `Makefile` gives you more than `all` (the default) and `install`:

| Target | What it does |
|---|---|
| `make clean` | delete object files, programs and libraries |
| `make distclean` | `clean` plus everything configure generated: back to a freshly unpacked tree |
| `make check` | run the test suite |
| `make install-strip` | install with debugging symbols stripped: much smaller files |
| `make uninstall` | remove what `make install` put in place (needs the same configured tree) |

## When configure fails

Configure only prints a short complaint and points to `config.log`:

```
configure: error: C compiler cannot create executables
See 'config.log' for more details
```

`config.log` is huge, and its last part is a dump of every variable, so don't page up from the bottom. Open it with `less config.log`, press `G` to jump to the end, then search **backwards** with `?` for the last `checking` line configure printed, here `?C compiler works`. The real error sits just below the match:

```
configure:3841: checking whether the C compiler works
configure:3863: gcc  I/opt/zlib/include  conftest.c  >&5
gcc: error: I/opt/zlib/include: No such file or directory
configure:3867: $? = 1
configure:3905: result: no
```

## pkg-config

A package that needs a library must know where its headers are and which flags link it. Many libraries answer this through **pkg-config** (on most distributions the command is provided by `pkgconf`):

```
$ pkg-config --cflags --libs zlib
-lz
$ pkg-config --modversion zlib
1.3.1
$ pkg-config --list-all
```

`--cflags` printed nothing here because zlib's headers are in the standard place. Configure scripts call `pkg-config` for you:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 120" role="img" aria-label="configure asks pkg-config for zlib. pkg-config looks through its search path, finds zlib.pc and answers with the compiler and linker flags, such as -lz.">
    <defs><marker id="pkgc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 40H268" marker-end="url(#pkgc-head)" />
    <path class="edge" d="M430 40H528" marker-end="url(#pkgc-head)" />
    <path class="edge" d="M270 80H172" marker-end="url(#pkgc-head)" />
    <text class="edge-label" x="220" y="30">zlib?</text>
    <text class="edge-label" x="480" y="30">reads</text>
    <text class="edge-label" x="220" y="104">-lz</text>
    <g class="node node--proc"><rect x="10" y="20" width="160" height="80" rx="8" /><text x="90" y="60">configure</text></g>
    <g class="node node--proc"><rect x="270" y="20" width="160" height="80" rx="8" /><text x="350" y="60">pkg-config</text></g>
    <g class="node node--muted"><rect x="530" y="20" width="160" height="80" rx="8" /><text x="610" y="60">zlib.pc</text></g>
  </svg>
  <figcaption>The .pc file is the library's own description of how to use it</figcaption>
</figure>

A `.pc` file is short text:

```
prefix=/usr
libdir=${prefix}/lib/x86_64-linux-gnu
includedir=${prefix}/include

Name: zlib
Description: zlib compression library
Version: 1.3.1
Libs: -L${libdir} -lz
Cflags: -I${includedir}
```

| Where .pc files come from | |
|---|---|
| search path | `pkg-config --variable pc_path pkg-config` shows it. Debian and Ubuntu include `/usr/local/lib/pkgconfig`; Fedora only searches `/usr/lib64/pkgconfig` and `/usr/share/pkgconfig` |
| development packages | most `.pc` files come with the `-dev` (Debian, Ubuntu) or `-devel` (Fedora) package: `libssl-dev` or `openssl-devel` for `openssl.pc` |
| other places | `PKG_CONFIG_PATH=/opt/openssl/lib/pkgconfig ./configure` adds a directory, or symlink the `.pc` file into a searched directory |

> **Key idea:** `./configure` turns templates into a `Makefile` that fits your system; `--prefix` and a few flag variables steer it, `config.log` explains its failures, and `pkg-config` tells it where libraries live.
