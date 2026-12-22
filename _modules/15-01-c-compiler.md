---
title: "The C compiler"
order: 1
level: dev-tools
summary: "Compile and link C programs, find libraries and headers, and keep shared libraries under control."
topics: ["cc", "ld", "ldd", "ld.so"]
takeaways:
  - "`cc -c` compiles each `.c` into a `.o` object file, and the linker joins objects and libraries into one executable."
  - "`undefined reference` is a link error: add `-lname` after the objects that use it, plus `-Ldir` for odd places."
  - "Shared libraries (`.so`) are found again at every start; `ldd prog` lists them and `=> not found` means it won't start."
  - "`ld.so` searches `LD_LIBRARY_PATH`, then RUNPATH, then the `ldconfig` cache; link with `-Wl,-rpath=dir` for odd locations."
  - "Never set `LD_LIBRARY_PATH` globally; a missing header usually means the `-dev` or `-devel` package, or `-Idir`."
---

Most programs on a Linux system are written in C or C++. You don't need to write C yourself, but knowing how a C program is built tells you where executables and shared libraries come from, and how to fix them when they won't build or won't start.

## Getting a compiler

Most distributions don't install one by default:

| Distribution | Install |
|---|---|
| Debian, Ubuntu | `sudo apt install build-essential` |
| Fedora, RHEL | `sudo dnf install gcc make` |

The usual compiler is GNU's `gcc`. The traditional name `cc` is a link to it on most systems. `clang`, from the LLVM project, is the main alternative and accepts almost the same options. Everything below works with all three names.

## One file

C source files end in `.c`. A complete program can fit in one:

```
#include <stdio.h>

int main() {
    printf("Hello from C.\n");
    return 0;
}
```

```
$ cc hello.c            # writes an executable called a.out
$ cc -o hello hello.c   # -o picks the name
$ ./hello
Hello from C.
```

## Several files

Real programs are split over many `.c` files. You build them in two steps:

1. **Compile** each source file into an **object file** (`.o`) with `-c`.
2. **Link** the object files into one executable.

```
$ cc -c main.c
$ cc -c aux.c
$ cc -o myprog main.o aux.o
```

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 230" role="img" aria-label="main.c and aux.c are each compiled with cc -c into main.o and aux.o. The linker, ld, combines both object files with the C library libc into the executable myprog.">
    <defs><marker id="cc-pipe-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="56" y="16">source</text>
    <text class="edge-label" x="285" y="16">object files</text>
    <text class="edge-label" x="664" y="16">executable</text>
    <path class="edge" d="M113 50H228" marker-end="url(#cc-pipe-head)" />
    <path class="edge" d="M113 150H228" marker-end="url(#cc-pipe-head)" />
    <text class="edge-label" x="170" y="40">cc -c</text>
    <text class="edge-label" x="170" y="140">cc -c</text>
    <path class="edge" d="M342 56L418 92" marker-end="url(#cc-pipe-head)" />
    <path class="edge" d="M342 144L418 108" marker-end="url(#cc-pipe-head)" />
    <path class="edge" d="M495 178V124" marker-end="url(#cc-pipe-head)" />
    <path class="edge" d="M572 100H608" marker-end="url(#cc-pipe-head)" />
    <g class="node node--proc"><rect x="1" y="30" width="110" height="40" rx="8" /><text x="56" y="50">main.c</text></g>
    <g class="node node--proc"><rect x="1" y="130" width="110" height="40" rx="8" /><text x="56" y="150">aux.c</text></g>
    <g class="node node--muted"><rect x="230" y="30" width="110" height="40" rx="8" /><text x="285" y="50">main.o</text></g>
    <g class="node node--muted"><rect x="230" y="130" width="110" height="40" rx="8" /><text x="285" y="150">aux.o</text></g>
    <g class="node node--call"><rect x="420" y="80" width="150" height="40" rx="8" /><text x="495" y="100">linker (ld)</text></g>
    <g class="node node--muted"><rect x="420" y="180" width="150" height="40" rx="8" /><text x="495" y="200">libc</text></g>
    <g class="node node--ok"><rect x="610" y="80" width="108" height="40" rx="8" /><text x="664" y="100">myprog</text></g>
  </svg>
  <figcaption>Compile each file on its own, then link everything into one program</figcaption>
</figure>

An object file holds machine code with loose ends: calls into other files and libraries aren't connected yet, and the kernel has no idea how to start it. The **linker**, `ld`, ties up those ends. You rarely run `ld` yourself: without `-c`, `cc` runs it for you.

Typing one command per file gets old fast. [make]({{ site.baseurl }}{% link _modules/15-02-make.md %}) automates it.

## Linking with libraries

A **library** is a bundle of precompiled object files that many programs reuse, plus header files that describe them. The math library, for example, provides `sin()` and `sqrt()`. Libraries come in at link time, and that's where things usually break. Forget one and the linker stops:

```
$ cc -o badobject badobject.o
/usr/bin/ld: badobject.o: in function `main':
badobject.c:(.text+0x9): undefined reference to `initscr'
collect2: error: ld returned 1 exit status
```

Look for **undefined reference** and the function name. A web search for `initscr` tells you it lives in the curses library, so add it with `-l`:

```
$ cc -o badobject badobject.o -lncurses
```

The name after `-l` is the file name without the `lib` prefix and the suffix:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>lib</code><small>prefix</small></span>
    <span class="part part--1"><code>ncurses</code><small>name</small></span>
    <span class="part part--2"><code>.so</code><small>type</small></span>
    <span class="part part--3"><code>.6</code><small>version</small></span>
  </div>
  <figcaption>libncurses.so.6: link it with -lncurses; the static version is libncurses.a</figcaption>
</figure>

| Option | Meaning |
|---|---|
| `-lname` | link against `libname.so` or `libname.a` |
| `-Ldir` | also look for libraries in `dir` |
| `-static` | use static libraries only |

Libraries outside the standard places need `-L`, before the `-l` that needs it:

```
$ cc -o badobject badobject.o -lncurses -L/usr/junk/lib -lcrud
```

The standard places are `/usr/lib` and its architecture subdirectory: `/usr/lib/x86_64-linux-gnu` on Debian and Ubuntu, `/usr/lib64` on Fedora. On current distributions `/lib` is a link to `/usr/lib`.

> **Note:** put `-l` options after the object files that use them. The linker reads left to right, and a library named too early may be skipped. An undefined reference can also be one of your own functions: then an object file is missing from the command.

To check which functions a library defines, use `nm`: `nm --defined-only libfoo.a`, or `nm -D --defined-only` for a `.so` file.

One library is always linked unless you say otherwise: the **C standard library**, `libc`. Almost every program on the system uses its shared version, `libc.so.6`.

## Static or shared

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Static linking: the code from libfoo.a is copied into myprog at link time. Shared linking: myprog only names libfoo.so.1, and at run time ld.so finds that file and loads it.">
    <defs><marker id="cc-link-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="10" width="760" height="80" rx="10" />
    <rect class="band" x="0" y="110" width="760" height="80" rx="10" />
    <text class="band-label" x="16" y="50">Static</text>
    <text class="band-label" x="16" y="150">Shared</text>
    <path class="edge" d="M212 50H438" marker-end="url(#cc-link-head)" />
    <text class="edge-label" x="325" y="40">code copied at link time</text>
    <path class="edge" d="M212 150H298" marker-end="url(#cc-link-head)" />
    <text class="edge-label" x="255" y="140">names</text>
    <path class="edge" d="M402 150H558" marker-end="url(#cc-link-head)" />
    <text class="edge-label" x="480" y="140">loads at run time</text>
    <g class="node node--muted"><rect x="100" y="30" width="110" height="40" rx="8" /><text x="155" y="50">libfoo.a</text></g>
    <g class="node node--proc"><rect x="440" y="30" width="300" height="40" rx="8" /><text x="590" y="50">myprog + libfoo code</text></g>
    <g class="node node--proc"><rect x="100" y="130" width="110" height="40" rx="8" /><text x="155" y="150">myprog</text></g>
    <g class="node node--call"><rect x="300" y="130" width="100" height="40" rx="8" /><text x="350" y="150">ld.so</text></g>
    <g class="node node--ok"><rect x="560" y="130" width="180" height="40" rx="8" /><text x="650" y="150">libfoo.so.1</text></g>
  </svg>
  <figcaption>A static program carries its own copy; a shared one finds the library each time it starts</figcaption>
</figure>

| | Static (`.a`) | Shared (`.so`) |
|---|---|---|
| where the code lives | inside each executable | in one library file |
| disk and memory | one copy per program | one copy, shared by all processes |
| library gets a fix | rebuild every program | restart the programs that use it |
| at run time | nothing to find | the library must be found, or the program won't start |

When both versions exist, `cc` picks the shared one. Shared libraries are why an update sometimes asks you to restart services or reboot: running programs keep the old library until they restart.

## Which libraries a program needs

`ldd` lists them:

```
$ ldd /bin/bash
	linux-vdso.so.1 (0x00007ffd8a3f2000)
	libtinfo.so.6 => /lib/x86_64-linux-gnu/libtinfo.so.6 (0x00007f3c1a6b0000)
	libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x00007f3c1a400000)
	/lib64/ld-linux-x86-64.so.2 (0x00007f3c1a87d000)
```

| Part | Meaning |
|---|---|
| left of `=>` | the library name stored in the executable |
| right of `=>` | the file the dynamic linker found for it |
| `=> not found` | the program won't start until you fix this |
| last line | the dynamic linker itself |
| `linux-vdso.so.1` | a small library the kernel maps into every process; there is no file |

> **Note:** `ldd` may run the program's own loader, so don't point it at binaries you don't trust. `readelf -d prog | grep NEEDED` shows the names without running anything.

## How ld.so finds libraries

An executable stores only library names. At start-up the **dynamic linker** (`ld.so`, on x86-64 the file `/lib64/ld-linux-x86-64.so.2`) looks for each one, in this order:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="ld.so looks for a library in LD_LIBRARY_PATH, then the executable's RUNPATH, then /etc/ld.so.cache, then the default directories /lib and /usr/lib. If all miss, the program fails with library not found.">
    <defs><marker id="cc-search-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M173 30H219" marker-end="url(#cc-search-head)" />
    <path class="edge" d="M343 30H389" marker-end="url(#cc-search-head)" />
    <path class="edge" d="M543 30H589" marker-end="url(#cc-search-head)" />
    <path class="edge" d="M675 52V108" marker-end="url(#cc-search-head)" />
    <text class="edge-label" x="196" y="22">miss</text>
    <text class="edge-label" x="366" y="22">miss</text>
    <text class="edge-label" x="566" y="22">miss</text>
    <text class="edge-label" x="705" y="85">miss</text>
    <g class="node node--call"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">LD_LIBRARY_PATH</text></g>
    <g class="node node--ok"><rect x="221" y="10" width="120" height="40" rx="8" /><text x="281" y="30">RUNPATH</text></g>
    <g class="node node--proc"><rect x="391" y="10" width="150" height="40" rx="8" /><text x="466" y="30">ld.so.cache</text></g>
    <g class="node node--proc"><rect x="591" y="10" width="168" height="40" rx="8" /><text x="675" y="30">/lib, /usr/lib</text></g>
    <g class="node node--muted"><rect x="459" y="110" width="300" height="40" rx="8" /><text x="609" y="130">error: not found</text></g>
  </svg>
  <figcaption>The first match wins; RUNPATH is the safe way to point at an odd directory</figcaption>
</figure>

| Place | Where it comes from |
|---|---|
| `LD_LIBRARY_PATH` | an environment variable, a colon-separated list of directories |
| RUNPATH | a list built into the executable when it was linked (see below) |
| `/etc/ld.so.cache` | a fast index of the directories listed in `/etc/ld.so.conf` and `/etc/ld.so.conf.d/*.conf` |
| default directories | `/lib` and `/usr/lib` (or their 64-bit variants), always searched |

The configuration file usually just includes the `.d` directory, whose files list one directory per line:

```
$ cat /etc/ld.so.conf.d/x86_64-linux-gnu.conf
# Multiarch support
/usr/local/lib/x86_64-linux-gnu
/lib/x86_64-linux-gnu
/usr/lib/x86_64-linux-gnu
```

The cache is not updated by itself. After you add a directory to the configuration or a library to one of those directories, rebuild it (package managers do this for you):

```
# ldconfig -v
```

`-v` shows what it finds. `ldconfig -p` prints the current cache.

> **Note:** don't add every odd library directory to `ld.so.conf`. Every program sees what is in the cache, so you invite name clashes and a messy system. Give the program a RUNPATH instead.

## Linking with a runtime path

Say `myprog` needs `libweird.so.1` from `/opt/obscure/lib`. Link it like this:

```
$ cc -o myprog myprog.o -Wl,-rpath=/opt/obscure/lib -L/opt/obscure/lib -lweird
```

| Option | Used by | When |
|---|---|---|
| `-L/opt/obscure/lib` | the linker | now, to find the library while linking |
| `-Wl,-rpath=/opt/obscure/lib` | `ld.so` | at every start (`-Wl,` hands the option to `ld`) |

You need both. With only `-L`, linking works but the program fails to start:

```
$ ./myprog
./myprog: error while loading shared libraries: libweird.so.1: cannot open shared object file: No such file or directory
```

Check the result with `readelf -d myprog | grep PATH`. To change the path of an existing binary, use `patchelf --set-rpath DIR prog`, but setting it at link time is cleaner. (Linux executables and libraries use the **ELF** format, hence the names.)

> **Note:** the option is called `-rpath`, but on current distributions it writes a RUNPATH entry, searched after `LD_LIBRARY_PATH`. Older binaries may carry the legacy RPATH entry instead, which is searched before it.

## Avoiding trouble

Shared libraries go wrong in three ways: **missing** libraries, **slow** start-up, and **mismatched** versions. The number one cause is `LD_LIBRARY_PATH`.

- Never set it in shell startup files or while building software. `ld.so` then searches those directories for every library of every program you start: slow, and a library with the right name but the wrong version can sneak in.
- If one program you can't rebuild needs it, set it only for that program with a small wrapper script:

```
#!/bin/sh
LD_LIBRARY_PATH=/opt/crummy/lib
export LD_LIBRARY_PATH
exec /opt/crummy/bin/crummy.bin "$@"
```

The other classic problem is a library that changes its interface between minor versions and breaks programs built against the old one. Prevent it: install such libraries in one consistent place and link with a runtime path, or link obscure libraries statically.

## Header files

**Header files** (`.h`) declare the types and functions of a library, so the compiler can check your calls. `#include <stdio.h>` in the first example pulls one in. When the compiler can't find a header, it stops:

```
$ cc -c badinclude.c
badinclude.c:1:10: fatal error: notfound.h: No such file or directory
```

The default place is `/usr/include`. Headers for a library usually come in a separate package ending in `-dev` (Debian, Ubuntu) or `-devel` (Fedora), so a missing header often just means that package isn't installed. If the header sits somewhere else, add the directory with `-I`:

```
$ cc -c -I/usr/junk/include badinclude.c
```

| Form | Where it's looked for |
|---|---|
| `#include <file.h>` | the `-I` directories, then the system ones such as `/usr/include` |
| `#include "file.h"` | the source file's own directory first, then the same places |

A missing `"..."` header usually means the source code you have is incomplete.

## The preprocessor

Headers are actually handled by the **C preprocessor**, `cpp`, which rewrites the source before the compiler proper reads it. Its commands, **directives**, start with `#`. It knows nothing about C itself.

| Directive | What it does | From the command line |
|---|---|---|
| `#include <file>` | pastes in the whole file | `-Idir` adds a search directory |
| `#define NAME value` | replaces every `NAME` with `value` (a **macro**) | `-DNAME=value` |
| `#ifdef NAME` … `#endif` | keeps the code in between only if `NAME` is defined | `-DNAME` |
| `#if expr` … `#endif` | keeps the code only if `expr` is not zero | |

```
#ifdef DEBUG
    fprintf(stderr, "debug: starting up\n");
#endif
```

`cc -DDEBUG -c main.c` keeps that line; without `-DDEBUG` the compiler never sees it. To look at the preprocessor's output, run `cc -E main.c` (or `cpp main.c`).

> **Deeper:** how the kernel does this, in Part II: [Kernel C]({{ site.baseurl }}{% link _modules/19-05-kernel-c.md %}).

> **Key idea:** `cc -c` turns each `.c` file into a `.o`, and the linker joins them with libraries into a program. Shared libraries are found again at every start by `ld.so`: use `ldd` to check, a RUNPATH to point at odd places, and keep `LD_LIBRARY_PATH` out of your environment.
