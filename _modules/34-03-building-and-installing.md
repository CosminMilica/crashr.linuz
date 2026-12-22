---
title: "Building & installing"
order: 3
level: devices-and-modules
summary: "Two ways to build a module: in the tree with Kconfig and obj-m, or out of tree against a kernel build directory. Then modules_install, depmod, signing and compression."
topics: ["Kbuild", "Kconfig", "modules_install", "depmod"]
takeaways:
  - "One line, `obj-$(CONFIG_X) += x.o`, decides whether a file is built in (`y`) or a module (`m`); `tristate` allows both."
  - "Out of tree, build with `make -C KDIR M=$PWD` and a one-line `obj-m := x.o` Makefile."
  - "A module only loads into the kernel it was built for: `vermagic` in `.modinfo` must match."
  - "`modules_install` copies the `.ko` (external ones to `updates/`) and runs `depmod`; run `sudo depmod -a` after a manual copy."
  - "`CONFIG_MODULE_SIG_FORCE` refuses unsigned modules, while plain `CONFIG_MODULE_SIG` only taints them with `E`."
---

## Two ways to build

| | In-tree | Out-of-tree |
|---|---|---|
| Your code lives | inside the kernel source, e.g. `drivers/char/` | in its own directory |
| Build rules | `Makefile` line + `Kconfig` entry | a two-line `Makefile` |
| You build it with | the normal kernel build | `make -C <kernel build dir> M=$PWD` |
| Taint on load | none | `O` (out-of-tree) |
| Typical use | drivers that ship with Linux | a vendor driver, or your own experiment |

## In the tree

Take the existing driver `nwbutton` as a model. Two files describe it. In `drivers/char/Kconfig`, a **config entry** gives the option a type, a prompt, conditions and a help text:

```
config GREET
	tristate "Greeting device"
	depends on EXPERT
	default n
	help
	  Creates /dev/greet. Say M to build a module.
```

(`nwbutton` is `tristate "NetWinder Button"` with `depends on ARCH_NETWINDER`.) The fields:

| Line | Meaning |
|---|---|
| `tristate "text"` | the option has three values: `y` (built in), `m` (module), `n` (off). The quoted text is the prompt in `make menuconfig`. A plain `bool` has no `m` |
| `depends on ...` | hide the option unless the expression is true |
| `default ...` | the value if nobody chooses |
| `help` | shown in the menu; written for a user who has never seen your code |

The syntax is in `Documentation/kbuild/kconfig-language.rst`. In `drivers/char/Makefile`, one line connects the option to the object file:

```
obj-$(CONFIG_GREET)	+= greet.o
```

Kconfig turns `CONFIG_GREET` into `y`, `m` or empty, so the line expands to `obj-y += greet.o` (linked into the kernel image), `obj-m += greet.o` (built as `greet.ko`) or nothing. This one line is the whole difference between built-in and module: the same C file compiles either way, and `module_init()` becomes an ordinary boot-time initcall when it is built in.

## Out of the tree

The lab already did this. The `Makefile` holds one line, `obj-m := greet.o`, and you call Kbuild from the kernel's build directory:

```
$ make -C /lib/modules/$(uname -r)/build M=$PWD
$ make -C /lib/modules/$(uname -r)/build M=$PWD modules_install
```

`-C` changes into the kernel build directory (a symlink to the headers and `Makefile` of the **running** kernel, installed by your distribution's headers package). `M=$PWD` tells Kbuild "build the module in this directory". The kernel tree is then used as a library of build rules, so you never write compiler flags yourself. `Documentation/kbuild/modules.rst` describes every target.

In your lab VM you build against `~/linux` instead, since you are testing a kernel you built: `make -C ~/linux M=$PWD`.

> **Note:** a module only loads into the kernel it was built for. Its `.modinfo` carries a `vermagic` string (kernel release plus a few config flags), and `insmod` refuses a mismatch. With `CONFIG_MODVERSIONS` on, the module also stores a checksum for each symbol the module uses.

## Install and depmod

`make modules_install` (in the kernel tree, or with `M=` for your module) copies each `.ko` to `/lib/modules/<release>/`. The rules are in `scripts/Makefile.modinst`:

| Where | What goes there |
|---|---|
| `/lib/modules/<release>/kernel/` | modules built from the tree, in a mirror of the source layout |
| `/lib/modules/<release>/updates/` | external modules (the default `INSTALL_MOD_DIR`); searched before `kernel/` |
| `modules.order`, `modules.builtin` | the build order, and the list of drivers compiled into the kernel (`y`) |
| `modules.dep`, `modules.alias`, `modules.symbols` | written by `depmod`, the last step |

`depmod` scans every installed module once and writes the index files that `modprobe` reads. `modules.dep` holds, for each module, the modules it needs loaded first. The next module shows why that matters. `modules_install` runs `depmod` for you through `scripts/depmod.sh`; run `sudo depmod -a` by hand after copying a module in yourself.

## Signing and compression

Two Kconfig options change what ends up on disk:

| Option | Effect |
|---|---|
| `CONFIG_MODULE_SIG` | every module gets a signature appended at install; the kernel checks it at load and marks unsigned ones with taint `E` |
| `CONFIG_MODULE_SIG_FORCE` | refuse any module without a valid signature, instead of tainting |
| `CONFIG_MODULE_COMPRESS_ZSTD` (or `_XZ`, `_GZIP`) | compress at install: you get `foo.ko.zst` |

The kernel can decompress `.ko.zst`, `.ko.xz` and `.ko.gz` itself when `CONFIG_MODULE_DECOMPRESS` is on, otherwise `kmod` does it before calling `finit_module()`. Either way you still use plain names: `modprobe foo`. Distributions ship zstd or xz modules because a full set is hundreds of megabytes.

## Try it

On the host, see where installed modules live and what the index files look like. Output is from a typical x86-64 distribution kernel; paths and names vary:

```
$ ls /lib/modules/$(uname -r)
build  kernel  modules.alias  modules.builtin  modules.dep  modules.order  modules.symbols  updates ...
$ find /lib/modules/$(uname -r)/kernel -name 'ext4*'
/lib/modules/6.8.0-90-generic/kernel/fs/ext4/ext4.ko.zst
$ grep '^kernel/fs/ext4/ext4.ko' /lib/modules/$(uname -r)/modules.dep
kernel/fs/ext4/ext4.ko.zst: kernel/fs/jbd2/jbd2.ko.zst kernel/lib/crc16.ko.zst kernel/fs/mbcache.ko.zst
$ grep -c . /lib/modules/$(uname -r)/modules.builtin
1203
```

Check how your running kernel is configured (`/boot/config-*` on most distributions, or `/proc/config.gz`):

```
$ grep -E 'CONFIG_MODULE_(SIG|COMPRESS)' /boot/config-$(uname -r) | head -5
CONFIG_MODULE_SIG_FORMAT=y
CONFIG_MODULE_SIG=y
# CONFIG_MODULE_SIG_FORCE is not set
CONFIG_MODULE_COMPRESS_ZSTD=y
CONFIG_MODULE_COMPRESS_ALL=y
```

In your lab VM, install the `greet` module into a staging directory: `make -C ~/linux M=$PWD modules_install INSTALL_MOD_PATH=$HOME/stage`, then `ls ~/stage/lib/modules/*/updates/` (see [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})). `INSTALL_MOD_PATH` redirects the install so nothing touches the lab VM's own `/lib/modules`.

> **Key idea:** the same C file is built in or as a module depending on one `obj-$(CONFIG_X)` line and a tristate Kconfig entry. Out of tree you borrow the kernel's build system with `make -C ... M=$PWD`; `modules_install` plus `depmod` put the `.ko` where `modprobe` can find it and write the dependency index.
