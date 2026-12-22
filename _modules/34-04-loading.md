---
title: "Loading"
order: 4
level: devices-and-modules
summary: "insmod versus modprobe, the finit_module() system call, what load_module() does, and how a modalias in a uevent loads the right driver by itself."
topics: ["modprobe", "finit_module()", "load_module()", "modalias"]
takeaways:
  - "`insmod` takes a file path and ignores dependencies; `modprobe` takes a name and loads dependencies from `modules.dep` first."
  - "`blacklist x` only stops autoloading by alias, while `install x /bin/true` blocks the module for good."
  - "Both tools end in `finit_module()`, which needs `CAP_SYS_MODULE` and `kernel.modules_disabled` still 0."
  - "\"Unknown symbol\" means a symbol could not be resolved during `load_module()`; read `dmesg` right after a failed `insmod`."
  - "A device's `MODALIAS` is matched against `modules.alias` by udev, so drivers for new hardware load themselves."
---

## insmod and modprobe

Two tools load a module, and both come from the `kmod` package. They end in the same system call.

| Tool | Takes | Dependencies | Notes |
|---|---|---|---|
| `insmod path/to/x.ko` | a file path | none: fails if something is missing | one module, exactly as given; parameters after the name |
| `modprobe x` | a module **name** or alias | loads what `x` needs first, from `modules.dep` | reads `/etc/modprobe.d/*.conf`; `modprobe -r x` unloads, and its unused dependencies |
| `rmmod x` | a name | none | refuses if the module is in use |

`modprobe` is the one you use. The config directory `/etc/modprobe.d/` holds the rules, one directive per line:

| Directive | Effect |
|---|---|
| `options x param=1` | default parameters whenever `x` loads |
| `alias name x` | another name for `x` |
| `blacklist x` | stop **autoloading** `x` by alias. `modprobe x` by name still works |
| `install x /bin/true` | run a command instead of loading; the usual way to block a module for good |

The kernel command line has a stronger switch: `module_blacklist=x,y` (see [Kernel parameters]({{ site.baseurl }}{% link _modules/05-03-kernel-parameters.md %})). Drivers inside the initramfs get loaded there first ([initramfs]({{ site.baseurl }}{% link _modules/06-07-initramfs.md %})).

## The system call

Both tools read the `.ko`, decompress it if needed, and call one of two system calls, both defined in `kernel/module/main.c`:

| Call | You give it |
|---|---|
| `finit_module(fd, params, flags)` | a file descriptor to the `.ko`; the kernel reads the file itself. Flags: `MODULE_INIT_IGNORE_MODVERSIONS`, `MODULE_INIT_IGNORE_VERMAGIC`, `MODULE_INIT_COMPRESSED_FILE` |
| `init_module(image, len, params)` | the whole image already in memory; the older form |

The book knows only `init_module()`. `finit_module()` came later because a file descriptor lets security modules see **which file** is being loaded, and the kernel can verify it without trusting a user-space copy. The first check in both is `may_init_module()`: you need `CAP_SYS_MODULE`, and the sysctl `kernel.modules_disabled` must still be 0. Setting it to 1 is a one-way door that hardened systems close after boot.

## What load_module() does

Both calls end in `load_module()`. Its job is to turn an ELF relocatable object into running kernel code. In order:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="load_module steps: check the signature, validate the ELF file and early checks, lay out sections in kernel memory, resolve symbols, apply relocations, set up parameters and sysfs, then run the init function.">
    <defs><marker id="mod-load-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H198" marker-end="url(#mod-load-head)" />
    <path class="edge" d="M371 30H398" marker-end="url(#mod-load-head)" />
    <path class="edge" d="M571 30H598" marker-end="url(#mod-load-head)" />
    <path class="edge" d="M669 50V70H485V88" marker-end="url(#mod-load-head)" />
    <path class="edge" d="M398 110H371" marker-end="url(#mod-load-head)" />
    <path class="edge" d="M198 110H171" marker-end="url(#mod-load-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">1 signature</text></g>
    <g class="node node--proc"><rect x="200" y="10" width="170" height="40" rx="8" /><text x="285" y="30">2 validate</text></g>
    <g class="node node--call"><rect x="400" y="10" width="170" height="40" rx="8" /><text x="485" y="30">3 lay out, copy</text></g>
    <g class="node node--call"><rect x="600" y="10" width="139" height="40" rx="8" /><text x="669" y="30">4 symbols</text></g>
    <g class="node node--call"><rect x="400" y="90" width="170" height="40" rx="8" /><text x="485" y="110">5 relocations</text></g>
    <g class="node node--call"><rect x="200" y="90" width="170" height="40" rx="8" /><text x="285" y="110">6 params, sysfs</text></g>
    <g class="node node--ok"><rect x="1" y="90" width="170" height="40" rx="8" /><text x="86" y="110">7 run init</text></g>
  </svg>
  <figcaption>Any failure unwinds the earlier steps and returns an error to <code>modprobe</code></figcaption>
</figure>

| # | Step | Function |
|---|---|---|
| 1 | verify the appended signature, if any, before anything else touches the data | `module_sig_check()` |
| 2 | check the ELF headers and section table; then refuse a blacklisted name (`module_blacklist=`), check `vermagic`, and set license and out-of-tree taints | `elf_validity_cache_copy()`, `early_mod_check()` |
| 3 | pick memory for each section and copy it there | `layout_and_allocate()` |
| 4 | for every undefined symbol, find it in the kernel or in another loaded module's exports; enforce the GPL and namespace rules. A missing one fails the load with "Unknown symbol" | `simplify_symbols()`, `resolve_symbol()` |
| 5 | patch each instruction that referred to an address now known | `apply_relocations()` |
| 6 | parse the parameters you passed, create `/sys/module/<name>/` | `parse_args()`, `mod_sysfs_setup()` |
| 7 | call your init function; on success the init memory is freed | `do_init_module()` |

Step 4 is why "Unknown symbol in module" is the most common load error, and why `dmesg` right after a failed `insmod` is the first thing to read. A **failed init** (a negative return) unloads everything again, so your init function must undo its own partial work before returning an error.

## Autoloading

Nobody types `modprobe` for your keyboard. When the kernel finds a device, it sends a **uevent** (see [udev]({{ site.baseurl }}{% link _modules/03-05-udev.md %})) that includes a `MODALIAS` string describing it. Driver authors publish what they can drive with a device table:

```c
/* simplified: one table entry per hardware ID the driver supports */
static const struct pci_device_id ids[] = {
	{ PCI_DEVICE(0x8086, 0x10d3) },
	{ }
};
MODULE_DEVICE_TABLE(pci, ids);
```

At build time `scripts/mod/file2alias.c` turns that into alias strings stored in the module, like `pci:v00008086d000010D3sv*sd*bc*sc*i*`. `depmod` collects all of them into `modules.alias`. Then:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 60" role="img" aria-label="A device appears, the kernel sends a uevent with MODALIAS, udev runs modprobe with that alias, modprobe finds the module in modules.alias and loads it with finit_module, and the driver binds to the device.">
    <defs><marker id="mod-auto-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 30H138" marker-end="url(#mod-auto-head)" />
    <path class="edge" d="M271 30H298" marker-end="url(#mod-auto-head)" />
    <path class="edge" d="M431 30H458" marker-end="url(#mod-auto-head)" />
    <path class="edge" d="M591 30H648" marker-end="url(#mod-auto-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="110" height="40" rx="8" /><text x="56" y="30">new device</text></g>
    <g class="node node--call"><rect x="140" y="10" width="130" height="40" rx="8" /><text x="205" y="30">uevent</text></g>
    <g class="node node--proc"><rect x="300" y="10" width="130" height="40" rx="8" /><text x="365" y="30">udev</text></g>
    <g class="node node--proc"><rect x="460" y="10" width="130" height="40" rx="8" /><text x="525" y="30">modprobe</text></g>
    <g class="node node--ok"><rect x="650" y="10" width="89" height="40" rx="8" /><text x="694" y="30">driver</text></g>
  </svg>
  <figcaption>The kernel never loads a driver by itself: udev does, on its behalf</figcaption>
</figure>

One change since the book: the ID structs such as `struct pci_device_id` no longer sit in one big header. They are split into `include/linux/device-id/*.h`, which `include/linux/mod_devicetable.h` pulls in.

## Looking at loaded modules

| Where | Shows |
|---|---|
| `lsmod`, `/proc/modules` | name, size, use count, users, state, load address |
| `/sys/module/<name>/` | `parameters/`, `refcnt`, `holders/` (who uses it), `initstate`, `sections/` |
| `modinfo x` | `.modinfo` of the file: license, description, aliases, parameters, vermagic, signer |

Built-in drivers appear in `/sys/module/` too, with their parameters, but have no `refcnt` or `initstate`.

## Try it

On the host:

```
$ lsmod | head -4
Module                  Size  Used by
snd_hda_codec_hdmi     94208  1
snd_hda_intel          61440  0
nls_utf8               12288  1
$ modinfo ext4 | head -5
filename:       /lib/modules/6.8.0-90-generic/kernel/fs/ext4/ext4.ko.zst
softdep:        pre: crc32c
license:        GPL
description:    Fourth Extended Filesystem
author:         Remy Card, Stephen Tweedie, Andrew Morton, Andreas Dilger, Theodore Ts'o and others
$ modinfo -F alias ext4 | head -2
fs-ext4
ext3
```

See the use count and holders of a loaded module (`ext4` is used if you mount an ext4 filesystem):

```
$ cat /sys/module/ext4/refcnt; ls /sys/module/ext4/holders; cat /sys/module/ext4/initstate
2

live
```

In your lab VM (see [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})), load and unload the `greet` module, then watch what the kernel said:

```
root@virtme-ng:~/linux# insmod ../greet/greet.ko
root@virtme-ng:~/linux# lsmod | grep greet
greet                  12288  0
root@virtme-ng:~/linux# insmod ../greet/greet.ko
insmod: ERROR: could not insert module ../greet/greet.ko: File exists
root@virtme-ng:~/linux# rmmod greet && dmesg | tail -2
[   40.107714] greet: registered /dev/greet
[   44.552310] greet: unregistered
```

> **Key idea:** `modprobe` reads the dependency and alias indexes and calls `finit_module()`; `load_module()` verifies, lays out, links and relocates the ELF file, then runs your init. Drivers for new hardware load themselves because the device's `MODALIAS` is matched against `modules.alias` by udev.
