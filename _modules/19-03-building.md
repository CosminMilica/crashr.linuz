---
title: "Building"
order: 3
level: kernel-source
summary: "Kconfig and .config, the config targets that matter, a parallel build, and installing the kernel and its modules."
topics: ["Kconfig", ".config", "olddefconfig", "modules_install"]
takeaways:
  - "`Kconfig` files declare options, `.config` holds your choices, and `make` builds exactly what `.config` says."
  - "A `tristate` option is built in (`y`), a loadable module (`m`) or left out (`n`); a `bool` is only `y` or `n`."
  - "Start from your distribution config, run `make olddefconfig`, and optionally `make localmodconfig` to drop unused modules."
  - "`make -j$(nproc)` builds image and modules; `V=1` shows full commands, `O=` keeps the source clean, `LLVM=1` uses Clang."
  - "`vmlinux` is the ELF for debuggers, `bzImage` the bootable image; installing is a separate step that needs root."
---

## From source to kernel

Building the kernel is two steps: decide what goes in (the **configuration**), then compile. Installing is a third, separate step that needs root.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="The Kconfig files and a base .config go into a make config target, which writes .config. make -j then builds the kernel image bzImage and the modules, the .ko files. make modules_install install copies them to /lib/modules and /boot.">
    <defs><marker id="src-build-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 30L188 50" marker-end="url(#src-build-head)" />
    <path class="edge" d="M151 90L188 70" marker-end="url(#src-build-head)" />
    <path class="edge" d="M340 60H373" marker-end="url(#src-build-head)" />
    <path class="edge" d="M475 60H503" marker-end="url(#src-build-head)" />
    <path class="edge" d="M605 52L638 34" marker-end="url(#src-build-head)" />
    <path class="edge" d="M605 68L638 86" marker-end="url(#src-build-head)" />
    <path class="edge" d="M689 110V170H573" marker-end="url(#src-build-head)" />
    <path class="edge" d="M330 170H273" marker-end="url(#src-build-head)" />
    <text class="edge-label" x="610" y="160">sudo</text>
    <g class="node node--muted"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">Kconfig files</text></g>
    <g class="node node--muted"><rect x="1" y="70" width="150" height="40" rx="8" /><text x="76" y="90">base .config</text></g>
    <g class="node node--call"><rect x="190" y="40" width="150" height="40" rx="8" /><text x="265" y="60">make *config</text></g>
    <g class="node node--proc"><rect x="375" y="40" width="100" height="40" rx="8" /><text x="425" y="60">.config</text></g>
    <g class="node node--call"><rect x="505" y="40" width="100" height="40" rx="8" /><text x="555" y="60">make -j</text></g>
    <g class="node node--ok"><rect x="640" y="10" width="98" height="40" rx="8" /><text x="689" y="30">bzImage</text></g>
    <g class="node node--ok"><rect x="640" y="70" width="98" height="40" rx="8" /><text x="689" y="90">*.ko</text></g>
    <g class="node node--call"><rect x="330" y="150" width="240" height="40" rx="8" /><text x="450" y="170">modules_install install</text></g>
    <g class="node node--ok"><rect x="50" y="150" width="220" height="40" rx="8" /><text x="160" y="170">/lib/modules + /boot</text></g>
  </svg>
  <figcaption>Configure, build as your user, install as root</figcaption>
</figure>

The build uses `make`, so everything from [make]({{ site.baseurl }}{% link _modules/15-02-make.md %}) applies. The kernel's build system on top of it is called **Kbuild**.

## Kconfig and .config

Every feature and driver is a **config option** named `CONFIG_SOMETHING`. Each one is declared in a `Kconfig` file next to the code it controls, more than 20,000 of them in total:

```
config IKCONFIG_PROC
	bool "Enable access to .config through /proc/config.gz"
	depends on IKCONFIG && PROC_FS
	help
	  This option enables access to the kernel configuration file
	  through /proc/config.gz.
```

| Type | Values | Typical use |
|---|---|---|
| `bool` | `y` or `n` | a feature: `CONFIG_SMP`, `CONFIG_VMAP_STACK` |
| `tristate` | `y`, `m` or `n` | a driver: built in (`y`), built as a loadable module (`m`), or left out |
| `int`, `hex`, `string` | a value | a size or a name: `CONFIG_LOG_BUF_SHIFT=17` |

Your choices end up in **`.config`** at the top of the tree: one line per option, `# CONFIG_FOO is not set` for the ones that are off. The build then uses them in two ways:

- **To pick files**: Makefiles say `obj-$(CONFIG_IKCONFIG) += configs.o`, which becomes `obj-y` (built in), `obj-m` (module) or nothing.
- **In the code**: the options become macros in `include/generated/autoconf.h`, tested with `#ifdef CONFIG_FOO` or, better, `if (IS_ENABLED(CONFIG_FOO))` (from `include/linux/kconfig.h`), which keeps both branches visible to the compiler.

## Making a .config

| Command | What it does |
|---|---|
| `make defconfig` | a default config for your architecture (`arch/x86/configs/x86_64_defconfig`, ...) |
| `make menuconfig` | browse and change options in a terminal menu (needs `ncurses`); `nconfig`, `xconfig` and `gconfig` are alternatives |
| `make olddefconfig` | take an existing `.config` and give every *new* option its default, without asking |
| `make oldconfig` | the same, but asks you about each new option |
| `make localmodconfig` | start from the running kernel's config and drop every module that isn't loaded right now |
| `make tinyconfig` | the smallest kernel that builds |
| `make kvm_guest.config` | merge a config *fragment* (`kernel/configs/*.config`) into your `.config` |
| `make savedefconfig` | write a minimal `defconfig` file: only what differs from the defaults |
| `scripts/config --enable FOO` | change one option from a script (`--disable`, `--module`, `--set-str`) |

The usual recipe for a kernel that runs on the machine you are on: start from your distribution's config, update it, and optionally shrink it:

```
$ cp /boot/config-$(uname -r) .config      # or: zcat /proc/config.gz > .config
$ make olddefconfig                         # answer every new option with its default
$ make localmodconfig                       # optional: only the modules in use now
```

What changed since the book: it says to run `make oldconfig` before each build. `olddefconfig` does the same without stopping for questions, and it is what most people run today. `localmodconfig` did not exist and is the biggest time saver: a distribution config builds thousands of modules.

> **Note:** `localmodconfig` drops drivers for anything not plugged in or loaded right now (a USB disk, a VPN module). On Debian and Ubuntu, a distribution config also points `CONFIG_SYSTEM_TRUSTED_KEYS` at a certificate file you don't have, and the build fails: clear it with `scripts/config --set-str SYSTEM_TRUSTED_KEYS ''` (and the same for `SYSTEM_REVOCATION_KEYS`).

## Building

```
$ make -j$(nproc)
  CC      kernel/fork.o
  CC      mm/slub.o
  ...
  LD      vmlinux
  BUILD   arch/x86/boot/bzImage
Kernel: arch/x86/boot/bzImage is ready  (#1)
```

One `make` builds both the kernel image and all modules. The kernel's dependencies are correct, so run as many jobs as you have CPUs. The book's trick of redirecting output to `/dev/null` is no longer needed: Kbuild prints one short line per file by default, and warnings still stand out.

| Option | Effect |
|---|---|
| `-j$(nproc)` | one job per CPU |
| `V=1` | print the full compiler command for each file (when you need the exact flags) |
| `O=../build` | put every output file, `.config` included, in another directory; the source tree stays clean, and one tree can feed several builds |
| `LLVM=1` | build with Clang and the LLVM tools instead of GCC and binutils |
| `ARCH=arm64` | build for another architecture (with a cross compiler, or `LLVM=1`) |
| `W=1` | extra compiler warnings, as maintainers use them |

You can also build just a part: `make kernel/fork.o` compiles one file, `make mm/` one directory. That is handy while you edit. `ccache` speeds up rebuilds; the minimum tool versions are listed in `Documentation/process/changes.rst` (GCC 8.1 or Clang 17 today, GNU make 4.0, plus `flex`, `bison`, `bc` and the `libelf` and OpenSSL headers).

What comes out:

| File | What it is |
|---|---|
| `vmlinux` | the complete kernel as an uncompressed ELF file, with symbols: what debuggers and `perf` read |
| `arch/x86/boot/bzImage` | the compressed, bootable image (`arch/arm64/boot/Image.gz` on arm64) |
| `**/*.ko` | the modules |
| `System.map` | the address of every kernel symbol |

## Installing

```
$ sudo make modules_install      # modules into /lib/modules/<release>/
$ sudo make install              # kernel into /boot, plus initramfs and boot menu
```

The book has you copy `bzImage` to `/boot` and edit the GRUB configuration by hand. Today `make install` runs `scripts/install.sh`, which hands the files to your distribution's `installkernel`. That script copies the image and `System.map`, builds an [initramfs]({{ site.baseurl }}{% link _modules/06-07-initramfs.md %}) and regenerates the [GRUB]({{ site.baseurl }}{% link _modules/05-05-grub.md %}) menu. To install the kernel on other machines, `make bindeb-pkg` or `make binrpm-pkg` builds a normal package instead.

> **Note:** don't install a self-built kernel on a machine you depend on while you learn. Build and boot it in your lab VM, set up in [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %}), and keep a known-good kernel in the boot menu anywhere else.

## Try it

Look at the configuration of the kernel you are running (safe, read only):

```
$ ls /boot/config-$(uname -r)                 # most distributions ship it here
/boot/config-6.8.0-90-generic
$ zcat /proc/config.gz | grep -c '^CONFIG_'   # or here, if CONFIG_IKCONFIG_PROC=y
1832
$ zcat /proc/config.gz | grep -E '^CONFIG_(IKCONFIG_PROC|LOG_BUF_SHIFT|HZ)='
CONFIG_IKCONFIG_PROC=y
CONFIG_LOG_BUF_SHIFT=17
CONFIG_HZ=1000
$ ls /lib/modules/$(uname -r)/
build  kernel  modules.alias  modules.dep  modules.order  ...
```

`/lib/modules/<release>/` is exactly what `make modules_install` creates, and `build` points to the headers you need to compile modules against this kernel.

> **Key idea:** the `Kconfig` files declare the options, `.config` holds your choices, and `make` builds whatever `.config` says. Start from a known config (`defconfig` or your distribution's plus `olddefconfig`), build with `make -j$(nproc)`, and install with `modules_install` and `install` only where it is safe.
