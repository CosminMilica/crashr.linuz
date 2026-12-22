---
title: "Build systems"
order: 1
level: building-software
summary: "Why you might build from source, the four steps every build follows, and the build systems you will meet."
topics: ["source code", "autotools", "CMake", "Meson"]
takeaways:
  - "Build from source only for a reason: options, location, version or learning; your distribution builds and patches the rest."
  - "Every build is the same four steps: unpack, configure, build, install."
  - "Autotools use `./configure` then `make`, CMake uses `cmake -B build`, and Meson uses `meson setup build`."
  - "Install a compiler and `make` first: `build-essential` on Debian and Ubuntu."
---

## Why build from source

Almost everything on a Linux system, from the kernel to the browser, is available as source code. Your distribution already builds most of it for you and, just as important, ships security fixes quickly. So don't rebuild your whole system. Build a package yourself only when you have a reason:

| Reason | Example |
|---|---|
| control the options | turn on a feature the distribution left out |
| choose the location | install in your home directory, or keep two versions side by side |
| choose the version | the distribution is a few releases behind |
| learn | see how a package is put together |

## The four steps

Whatever the package, a build from source follows the same path:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 96" role="img" aria-label="Four steps from left to right: unpack the archive with tar, configure it with ./configure, build it with make, and install it with make install.">
    <defs><marker id="bsys-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M165 30H203" marker-end="url(#bsys-head)" />
    <path class="edge" d="M360 30H398" marker-end="url(#bsys-head)" />
    <path class="edge" d="M555 30H593" marker-end="url(#bsys-head)" />
    <g class="node node--muted"><rect x="10" y="10" width="155" height="40" rx="8" /><text x="87" y="30">unpack</text></g>
    <g class="node node--proc"><rect x="205" y="10" width="155" height="40" rx="8" /><text x="282" y="30">configure</text></g>
    <g class="node node--proc"><rect x="400" y="10" width="155" height="40" rx="8" /><text x="477" y="30">build</text></g>
    <g class="node node--ok"><rect x="595" y="10" width="155" height="40" rx="8" /><text x="672" y="30">install</text></g>
    <text class="edge-label" x="87" y="78">tar xf</text>
    <text class="edge-label" x="282" y="78">./configure</text>
    <text class="edge-label" x="477" y="78">make</text>
    <text class="edge-label" x="672" y="78">make install</text>
  </svg>
  <figcaption>The commands shown are the GNU autotools ones</figcaption>
</figure>

1. **Unpack** the source archive (see [Unpacking source]({{ site.baseurl }}{% link _modules/16-02-unpacking-source.md %})).
2. **Configure**: a tool inspects your system and your options, and writes the build files.
3. **Build**: `make` (or another builder) compiles and links the programs.
4. **Install**: copy the results into place, usually as root.

## Build systems you will meet

Each language has its own tools, but C and C++ projects mostly use one of three. The steps stay the same, only the commands change:

| | GNU autotools | CMake | Meson |
|---|---|---|---|
| you'll find | `configure`, `Makefile.in` | `CMakeLists.txt` | `meson.build` |
| configure | `./configure --prefix=/usr/local` | `cmake -B build -DCMAKE_INSTALL_PREFIX=/usr/local` | `meson setup build --prefix=/usr/local` |
| build | `make` | `cmake --build build` | `meson compile -C build` |
| install | `make install` | `cmake --install build` | `meson install -C build` |

This section uses **GNU autotools**: it is stable, many basic Linux tools use it, and it sits on top of plain `make`. Once you know it, the others feel familiar. **CMake** is the most common choice for new C and C++ projects, and **Meson** (which drives the fast `ninja` builder) is used by GNOME, systemd and many other system projects. Both keep all build output in a separate `build` directory.

## Get the tools first

You need a compiler, `make` and the usual helpers before anything builds:

| Distribution | Command |
|---|---|
| Debian, Ubuntu | `sudo apt install build-essential` |
| Fedora | `sudo dnf group install development-tools c-development` |

The Dev tools section explains what the compiler, linker and `make` do. Read it first if terms like *object file* or *shared library* are new to you.

> **Key idea:** every build is unpack, configure, build, install. The build system only changes the commands you type for each step.
