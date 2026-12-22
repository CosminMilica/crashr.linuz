---
title: "Params & exports"
order: 5
level: devices-and-modules
summary: "Module parameters from insmod, the command line and sysfs, and exported symbols: EXPORT_SYMBOL versus _GPL, symbol namespaces, /proc/kallsyms and Module.symvers."
topics: ["module_param()", "EXPORT_SYMBOL_GPL", "symbol namespaces", "kallsyms"]
takeaways:
  - "`module_param(name, type, perm)` publishes a variable; `perm` 0 means load-time only, `0444` read-only, `0644` writable."
  - "A writable parameter changes with no lock, so use it for simple flags and read it once per operation."
  - "You can set a parameter on load, in `/etc/modprobe.d/`, as `module.param=value` on the kernel command line, or through sysfs."
  - "`EXPORT_SYMBOL_GPL` hides a symbol from non-GPL modules, which then get \"Unknown symbol\"."
  - "Namespaces need `MODULE_IMPORT_NS(\"NAME\")` with the name as a quoted string, or the load fails with \"does not import it\"."
---

## Parameters

A module can take settings. You declare a C variable and one macro turns it into a named parameter (`include/linux/moduleparam.h`):

```c
/* simplified: add to greet.c, and make greet_read() pick the text */
static bool shout;
module_param(shout, bool, 0644);
MODULE_PARM_DESC(shout, "say it loud");

static int ids[4];
static int nids;
module_param_array(ids, int, &nids, 0444);
MODULE_PARM_DESC(ids, "up to four ids");
```

| Macro | Meaning |
|---|---|
| `module_param(name, type, perm)` | the variable `name` is also the parameter name |
| `module_param_named(name, var, type, perm)` | expose `var` under a different name |
| `module_param_array(name, type, &count, perm)` | comma-separated list; `count` is filled with how many were given |
| `MODULE_PARM_DESC(name, "text")` | help text, shown by `modinfo` |

The `type` is one of `byte`, `short`, `ushort`, `int`, `uint`, `long`, `ulong`, `bool`, `invbool` or `charp` (a string). Anything else needs `module_param_cb()` with your own get and set functions. The `perm` argument is a file mode for the parameter's file in sysfs:

| `perm` | Result in `/sys/module/<m>/parameters/` |
|---|---|
| `0` | no file; the parameter is only settable at load |
| `0444` | read-only file |
| `0644` | root can write it at run time; your code sees the new value at once |

> **Note:** a writable parameter is changed behind your back, with no lock. Use it for simple flags and numbers, and read it once per operation. For strings (`charp`) or anything that must change in step with other state, use `0444`, or take a lock in a `module_param_cb()` setter. Parameters made with `module_param_unsafe()` taint the kernel when set.

## Four ways to set one

| Where | Example | When it applies |
|---|---|---|
| on load | `insmod greet.ko shout=1` or `modprobe greet shout=1` | this load only |
| `/etc/modprobe.d/greet.conf` | `options greet shout=1` | every `modprobe greet` |
| kernel command line | `greet.shout=1` | at boot; also when the module is loaded later, because `modprobe` reads `/proc/cmdline` |
| sysfs, at run time | `echo 1 > /sys/module/greet/parameters/shout` | only if `perm` allows writing |

The form `module.param=value` on the kernel command line is the same for built-in drivers and for modules (see [Kernel parameters]({{ site.baseurl }}{% link _modules/05-03-kernel-parameters.md %})). For built-in code it is the **only** way to set them, since nobody calls `insmod`. The files appear in sysfs ([sysfs]({{ site.baseurl }}{% link _modules/03-02-sysfs.md %})) the moment `mod_sysfs_setup()` runs during the load.

## Exported symbols

A module is linked against the kernel at load time, as the previous module showed. It can only use functions and variables the kernel has **exported**. Everything else is private, even though it sits in the same address space:

| Macro | Who can link to it |
|---|---|
| `EXPORT_SYMBOL(sym)` | any module |
| `EXPORT_SYMBOL_GPL(sym)` | modules whose license is GPL-compatible: a proprietary module gets "Unknown symbol" |
| `EXPORT_SYMBOL_NS(sym, "NS")`, `EXPORT_SYMBOL_NS_GPL(sym, "NS")` | the same, but only modules that **import** the namespace `NS` |

`misc_register()` from the first module is a plain `EXPORT_SYMBOL`, which is why a non-GPL module could register a misc device. Newer, more internal interfaces are mostly `_GPL`.

A **namespace** is a label on a group of symbols. It tells a reviewer which module a given import comes from, and stops a driver from depending on an interface by accident. The importing module declares it:

```c
/* in the exporting module, simplified */
EXPORT_SYMBOL_NS_GPL(usb_stor_suspend, "USB_STORAGE");

/* in a module that uses it */
MODULE_IMPORT_NS("USB_STORAGE");
```

Look at the quotes. The book predates namespaces altogether, and older kernel code and online examples write the name bare, `MODULE_IMPORT_NS(USB_STORAGE)`. Today the argument is a string, as in `Documentation/core-api/symbol-namespaces.rst` and `include/linux/export.h`. Without the import line the load fails with "does not import it" (`verify_namespace_is_imported()` in `kernel/module/main.c`).

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 230" role="img" aria-label="Three modules link to a kernel symbol table. A proprietary module can use a plain export but is refused a GPL export. A GPL module that imports the USB_STORAGE namespace can use the namespaced export.">
    <defs><marker id="mod-sym-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 30H398" marker-end="url(#mod-sym-head)" />
    <path class="edge" d="M221 120H398" marker-end="url(#mod-sym-head)" />
    <path class="edge" d="M221 210H398" marker-end="url(#mod-sym-head)" />
    <path class="edge" d="M221 40L398 110" marker-end="url(#mod-sym-head)" />
    <text class="edge-label" x="310" y="22">ok</text>
    <text class="edge-label" x="275" y="92">refused</text>
    <text class="edge-label" x="310" y="202">ok, imported</text>
    <g class="node node--proc"><rect x="1" y="10" width="220" height="40" rx="8" /><text x="111" y="30">proprietary module</text></g>
    <g class="node node--proc"><rect x="1" y="100" width="220" height="40" rx="8" /><text x="111" y="120">GPL module</text></g>
    <g class="node node--proc"><rect x="1" y="190" width="220" height="40" rx="8" /><text x="111" y="210">GPL + MODULE_IMPORT_NS</text></g>
    <g class="node node--call"><rect x="400" y="10" width="339" height="40" rx="8" /><text x="569" y="30">kthread_should_stop: EXPORT_SYMBOL</text></g>
    <g class="node node--muted"><rect x="400" y="100" width="339" height="40" rx="8" /><text x="569" y="120">kthread_data: EXPORT_SYMBOL_GPL</text></g>
    <g class="node node--ok"><rect x="400" y="190" width="339" height="40" rx="8" /><text x="569" y="210">usb_stor_suspend: _NS_GPL</text></g>
  </svg>
  <figcaption>The export macro decides who may link; the license and the imports of the module decide who does</figcaption>
</figure>

## Seeing the table

`/proc/kallsyms` lists the kernel's symbols and those of loaded modules, whether exported or not. It is meant for debuggers and `perf`; each line is address, type, name and module. Without root, addresses read as zero (`kernel.kptr_restrict`).

| Type | Meaning |
|---|---|
| `T`, `t` | code (capital = global) |
| `D`, `d`, `B`, `b` | data, uninitialized data |
| `R`, `r` | read-only data |

The **exported** subset, with the license and namespace, is written at build time to `Module.symvers`: one line per symbol (CRC, name, module, export type, namespace), described in `Documentation/kbuild/modules.rst`. An out-of-tree module that uses a symbol from another module (not from vmlinux) needs the exporting module's `Module.symvers` to build.

## Try it

On the host (root shows real addresses):

```
$ grep -c ' T ' /proc/kallsyms
31804
$ grep -w -e kthread_data -e misc_register /proc/kallsyms
ffffffff8a5b2c40 T misc_register
ffffffff8a1f6a10 T kthread_data
$ ls /sys/module/*/parameters | head -6
/sys/module/8250/parameters:
nr_uarts
share_irqs
skip_txen_test

/sys/module/auth_rpcgss/parameters:
$ modinfo -p snd_hda_intel | head -2
power_save:Automatic power-saving timeout (in seconds, 0 = disable). (int)
model:Use the given board model. (array of charp)
```

The first line of that last command shows the `MODULE_PARM_DESC` text and the type at the end. In your lab VM (see [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})), add the parameter code to `greet.c`, rebuild, then:

```
root@virtme-ng:~/linux# insmod ../greet/greet.ko ids=3,5
root@virtme-ng:~/linux# cat /sys/module/greet/parameters/ids
3,5
root@virtme-ng:~/linux# cat /dev/greet; echo 1 > /sys/module/greet/parameters/shout; cat /dev/greet
hello from the kernel
HELLO FROM THE KERNEL
root@virtme-ng:~/linux# ls -l /sys/module/greet/parameters/
-r--r--r-- 1 root root 4096 Dec 22 10:44 ids
-rw-r--r-- 1 root root 4096 Dec 22 10:44 shout
```

> **Key idea:** parameters are variables published by `module_param()`, settable at load, on the command line and, with a write permission, at run time through `/sys/module/<m>/parameters/`. Exports are the module's contract with the kernel: `_GPL` restricts them by license, and a namespace must be imported by name, as a quoted string.
